/** Makes a project named after the request, opens it, and leaves the request for Stacky to build there. */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { messageOf } from '../../lib/api';
import { repo } from '../../lib/repo';
import { toast } from '../../lib/toast';
import { emptyGraph, type Graph } from '../../shared/graph';
import { useStacky } from './store';
import { titleFrom } from './title';

export function useNewFile() {
  const [starting, setStarting] = useState(false);
  const navigate = useNavigate();
  async function start(prompt: string, { graph = emptyGraph(), folderId = null, workspaceId = null, replace = false }: { graph?: Graph; folderId?: string | null; workspaceId?: string | null; replace?: boolean } = {}) {
    if (starting) return;
    setStarting(true);
    try {
      const id = await repo.create(titleFrom(prompt), graph, folderId, workspaceId);
      useStacky.setState({ pending: { id, prompt } });
      navigate(`/a/${id}`, { replace });
    } catch (e) {
      toast(messageOf(e), 'error');
      setStarting(false);
    }
  }
  return { start, starting };
}
