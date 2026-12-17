"use client";

import { useCallback, useEffect, useState } from "react";

import {
  createLeadAction,
  deleteLeadAction,
  deleteLeadActionLead,
  getAllLeadActions,
  getLeadActionsByLeadId,
  updateLeadAction,
  updateLeadActionLead,
} from "../repositories/leadActionsRepository";
import type {
  CreateLeadActionInput,
} from "../repositories/leadActionsRepository";
import type {
  LeadAction,
  LeadActionLead,
  LeadActionWithLead,
} from "../types";

export function useLeadActions(leadId?: number) {
  const [actions, setActions] = useState<LeadActionWithLead[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data =
      leadId === undefined
        ? await getAllLeadActions()
        : await getLeadActionsByLeadId(leadId);
    setActions(data);
    setIsLoading(false);
  }, [leadId]);

  useEffect(() => {
    let cancelled = false;
    const load =
      leadId === undefined
        ? getAllLeadActions()
        : getLeadActionsByLeadId(leadId);
    void load.then((data) => {
      if (!cancelled) {
        setActions(data);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [leadId]);

  const addAction = useCallback(
    async (input: CreateLeadActionInput) => {
      const id = await createLeadAction(input);
      await refresh();
      return id;
    },
    [refresh],
  );

  const editAction = useCallback(
    async (
      id: number,
      data: Partial<Pick<LeadAction, "title" | "details">>,
      leadIds?: number[],
    ) => {
      await updateLeadAction(id, data, leadIds);
      await refresh();
    },
    [refresh],
  );

  const editActionLead = useCallback(
    async (
      id: number,
      data: Partial<
        Pick<LeadActionLead, "status" | "dueDate" | "sourceTouchpointId">
      >,
    ) => {
      await updateLeadActionLead(id, data);
      await refresh();
    },
    [refresh],
  );

  const removeActionLead = useCallback(
    async (id: number) => {
      await deleteLeadActionLead(id);
      await refresh();
    },
    [refresh],
  );

  const removeAction = useCallback(
    async (id: number) => {
      await deleteLeadAction(id);
      await refresh();
    },
    [refresh],
  );

  const loadActionsForLead = useCallback((leadId: number) => {
    return getLeadActionsByLeadId(leadId);
  }, []);

  return {
    actions,
    isLoading,
    refresh,
    addAction,
    editAction,
    editActionLead,
    removeActionLead,
    removeAction,
    loadActionsForLead,
  };
}
