"""File parsing — PyMuPDF for PDFs, text reader, image metadata, email parsing."""

import email
import email.utils
import mimetypes
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

import fitz  # PyMuPDF


@dataclass
class ParsedArtifact:
    filename: str
    file_type: str  # MIME type
    artifact_type: str  # pdf, image, text, email
    extracted_text: str | None
    file_size_bytes: int
    content_date: datetime | None = field(default=None)  # date extracted from content


IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tiff"}


def detect_artifact_type(filename: str, file_path: str | None = None) -> str:
    ext = Path(filename).suffix.lower()

    if ext == ".pdf":
        return "pdf"
    if ext in IMAGE_TYPES:
        return "image"
    if ext in {".eml", ".msg"}:
        return "email"
    if ext == ".ipynb":
        return "text"

    # For everything else, check if it's binary by content
    if file_path:
        try:
            with open(file_path, "rb") as f:
                chunk = f.read(8192)
            if b"\x00" in chunk:
                return "binary"
        except OSError:
            return "binary"

    return "text"


def extract_pdf_date(file_path: str) -> datetime | None:
    """Extract creation or modification date from PDF metadata."""
    try:
        doc = fitz.open(file_path)
        meta = doc.metadata
        doc.close()
        # Try modDate first, then creationDate
        for key in ("modDate", "creationDate"):
            val = meta.get(key, "")
            if val:
                # PDF dates look like "D:20230415120000+00'00'" or "D:20230415120000"
                val = val.replace("D:", "").replace("'", "")
                try:
                    # Try with timezone offset
                    if "+" in val or val.count("-") > 0:
                        # Normalize: "20230415120000+0000" → parse
                        dt_str = val[:14]
                        dt = datetime.strptime(dt_str, "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
                        return dt
                    else:
                        dt = datetime.strptime(val[:14], "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
                        return dt
                except (ValueError, IndexError):
                    continue
    except Exception:
        pass
    return None


def extract_pdf_text(file_path: str) -> str:
    doc = fitz.open(file_path)
    text_parts = []
    for page in doc:
        text_parts.append(page.get_text())
    doc.close()
    return "\n".join(text_parts).strip()


def extract_text_file(file_path: str) -> str:
    return Path(file_path).read_text(encoding="utf-8", errors="replace")


def extract_eml_date(file_path: str) -> datetime | None:
    """Extract the Date header from an .eml file as a datetime."""
    with open(file_path, "rb") as f:
        msg = email.message_from_binary_file(f)
    date_str = msg.get("Date")
    if date_str:
        parsed = email.utils.parsedate_to_datetime(date_str)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed
    return None


def extract_eml_text(file_path: str) -> str:
    """Extract text content from .eml email files."""
    with open(file_path, "rb") as f:
        msg = email.message_from_binary_file(f)

    parts = []

    # Headers
    for header in ["From", "To", "Cc", "Subject", "Date"]:
        val = msg.get(header)
        if val:
            parts.append(f"{header}: {val}")

    parts.append("")  # blank line after headers

    # Body
    if msg.is_multipart():
        for part in msg.walk():
            content_type = part.get_content_type()
            if content_type == "text/plain":
                payload = part.get_payload(decode=True)
                if payload:
                    parts.append(payload.decode("utf-8", errors="replace"))
            elif content_type == "text/html":
                payload = part.get_payload(decode=True)
                if payload:
                    # Basic HTML stripping — just get the text
                    text = payload.decode("utf-8", errors="replace")
                    # Crude but functional for MVP
                    import re
                    text = re.sub(r"<[^>]+>", " ", text)
                    text = re.sub(r"\s+", " ", text).strip()
                    parts.append(text)
    else:
        payload = msg.get_payload(decode=True)
        if payload:
            parts.append(payload.decode("utf-8", errors="replace"))

    return "\n".join(parts).strip()


def extract_notebook_text(file_path: str) -> str:
    """Extract code and markdown content from Jupyter notebooks."""
    import json
    with open(file_path, "r", encoding="utf-8", errors="replace") as f:
        nb = json.load(f)

    parts = []
    for cell in nb.get("cells", []):
        cell_type = cell.get("cell_type", "")
        source = "".join(cell.get("source", []))
        if cell_type == "markdown":
            parts.append(source)
        elif cell_type == "code":
            parts.append(f"```python\n{source}\n```")
    return "\n\n".join(parts).strip()


def parse_file(file_path: str, filename: str) -> ParsedArtifact:
    file_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
    artifact_type = detect_artifact_type(filename, file_path)
    file_size = Path(file_path).stat().st_size

    if artifact_type == "binary":
        raise ValueError(f"Binary file: {filename}")

    extracted_text = None
    content_date = None

    if artifact_type == "pdf":
        extracted_text = extract_pdf_text(file_path)
        content_date = extract_pdf_date(file_path)
    elif artifact_type == "email":
        file_type = "message/rfc822"
        extracted_text = extract_eml_text(file_path)
        content_date = extract_eml_date(file_path)
    elif artifact_type == "text" and Path(filename).suffix.lower() == ".ipynb":
        file_type = "application/x-ipynb+json"
        extracted_text = extract_notebook_text(file_path)
    elif artifact_type == "text":
        extracted_text = extract_text_file(file_path)
    elif artifact_type == "image":
        extracted_text = f"Image file: {filename}"

    return ParsedArtifact(
        filename=filename,
        file_type=file_type,
        artifact_type=artifact_type,
        extracted_text=extracted_text,
        file_size_bytes=file_size,
        content_date=content_date,
    )
