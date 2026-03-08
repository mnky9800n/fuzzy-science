export type EmbeddingStatus = "embedded" | "outdated" | "pending";

export interface Artifact {
  id: string;
  filename: string;
  original_path: string | null;
  file_type: string;
  artifact_type: string;
  file_size_bytes: number | null;
  file_created_at: string | null;
  file_modified_at: string | null;
  ingested_at: string;
  extracted_text: string | null;
  embedding_status: EmbeddingStatus;
}

export interface Cluster {
  id: string;
  time_start: string | null;
  time_end: string | null;
  label: string | null;
  takeaway: string | null;
  created_at: string;
}

export interface ClusterMembership {
  id: string;
  cluster_id: string;
  artifact_id: string;
  similarity_score: number | null;
  rank: number | null;
}

export interface Annotation {
  id: string;
  artifact_id: string;
  tag: string | null;
  comment: string | null;
  created_at: string;
}

export interface ProcessingEvent {
  type: string;
  message: string;
  progress?: number;
  total?: number;
}

export interface TimelineCluster {
  id: string;
  label: string | null;
  takeaway: string | null;
  time_start: string | null;
  time_end: string | null;
  artifact_count: number;
}

export interface ClusterDetail {
  id: string;
  label: string | null;
  takeaway: string | null;
  time_start: string | null;
  time_end: string | null;
  created_at: string | null;
  artifacts: ClusterArtifact[];
}

export interface ClusterArtifact {
  id: string;
  filename: string;
  artifact_type: string;
  file_type: string;
  file_size_bytes: number | null;
  file_modified_at: string | null;
  similarity_score: number | null;
  rank: number | null;
}

export interface ResearchTheme {
  id: string;
  title: string;
  description: string | null;
  time_first_seen: string | null;
  time_latest: string | null;
  is_novel: boolean;
  artifact_count: number;
  cluster_ids: string[];
  created_at: string | null;
}

export interface ThemeDetail {
  id: string;
  title: string;
  description: string | null;
  time_first_seen: string | null;
  time_latest: string | null;
  is_novel: boolean;
  artifacts: ThemeArtifact[];
  clusters: ThemeCluster[];
}

export interface ThemeArtifact {
  id: string;
  filename: string;
  artifact_type: string;
  file_type: string;
  file_size_bytes: number | null;
  file_modified_at: string | null;
  relevance_score: number | null;
  rank: number | null;
}

export interface ThemeCluster {
  id: string;
  label: string | null;
  takeaway: string | null;
  time_start: string | null;
  time_end: string | null;
}
