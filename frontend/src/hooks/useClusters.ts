import { useState, useEffect } from "react";
import { listClusters } from "../api/clusters";
import type { Cluster } from "../types";

export function useClusters() {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    setLoading(true);
    listClusters()
      .then(setClusters)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(refresh, []);

  return { clusters, loading, refresh };
}
