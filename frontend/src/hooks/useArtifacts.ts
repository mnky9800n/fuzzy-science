import { useState, useEffect } from "react";
import { listArtifacts } from "../api/artifacts";
import type { Artifact } from "../types";

export function useArtifacts() {
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    setLoading(true);
    listArtifacts()
      .then(setArtifacts)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(refresh, []);

  return { artifacts, loading, refresh };
}
