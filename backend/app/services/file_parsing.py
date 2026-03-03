"""File parsing — PyMuPDF for PDFs, text reader, image metadata."""

import mimetypes
from dataclasses import dataclass
from pathlib import Path

import fitz  # PyMuPDF


@dataclass
class ParsedArtifact:
    filename: str
    file_type: str  # MIME type
    artifact_type: str  # pdf, image, text
    extracted_text: str | None
    file_size_bytes: int


SUPPORTED_IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tiff"}
SUPPORTED_TEXT_TYPES = {".txt", ".md", ".markdown", ".rst", ".csv", ".json", ".yaml", ".yml", ".toml",
                        ".py", ".js", ".ts", ".tsx", ".jsx", ".html", ".css", ".sh", ".bash",
                        ".r", ".rmd", ".sql", ".xml", ".ini", ".cfg", ".conf", ".log",
                        ".tex", ".bib", ".ipynb"}
# Files that are text despite having no extension or starting with a dot
TEXT_FILENAMES = {"README", "LICENSE", "Makefile", "Dockerfile", "Vagrantfile",
                  ".gitignore", ".gitattributes", ".env", ".env.example",
                  ".dockerignore", ".editorconfig", ".flake8", ".pylintrc"}


def detect_artifact_type(filename: str) -> str:
    ext = Path(filename).suffix.lower()
    basename = Path(filename).name

    if ext == ".pdf":
        return "pdf"
    if ext in SUPPORTED_IMAGE_TYPES:
        return "image"
    if ext in SUPPORTED_TEXT_TYPES:
        return "text"
    if basename in TEXT_FILENAMES:
        return "text"
    # Extensionless files or unknown extensions — try reading as text
    if not ext or ext not in SUPPORTED_IMAGE_TYPES:
        return "text"
    raise ValueError(f"Unsupported file type: {ext}")


def extract_pdf_text(file_path: str) -> str:
    doc = fitz.open(file_path)
    text_parts = []
    for page in doc:
        text_parts.append(page.get_text())
    doc.close()
    return "\n".join(text_parts).strip()


def extract_text_file(file_path: str) -> str:
    return Path(file_path).read_text(encoding="utf-8", errors="replace")


def parse_file(file_path: str, filename: str) -> ParsedArtifact:
    file_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
    artifact_type = detect_artifact_type(filename)
    file_size = Path(file_path).stat().st_size

    extracted_text = None
    if artifact_type == "pdf":
        extracted_text = extract_pdf_text(file_path)
    elif artifact_type == "text":
        extracted_text = extract_text_file(file_path)
    elif artifact_type == "image":
        # For images, use filename + path as text proxy (vision embedding later)
        extracted_text = f"Image file: {filename}"

    return ParsedArtifact(
        filename=filename,
        file_type=file_type,
        artifact_type=artifact_type,
        extracted_text=extracted_text,
        file_size_bytes=file_size,
    )
