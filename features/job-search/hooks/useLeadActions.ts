"use client";

import { useCallback, useEffect, useState } from "react";

import {
  createLeadAction,
  deleteLeadAction,
  deleteLeadActionLead,
  getAllLeadActions,
  getAllLeadActionTasks,
  getLeadActionsByLeadId,
  linkLeadActionToLead,
  updateLeadAction,
  updateLeadActionLead,
} from "../repositories/leadActionsRepository";
import type {
  CreateLeadActionInput,
  LinkLeadActionInput,
} from "../repositories/leadActionsRepository";
import type {
  LeadAction,
  LeadActionLead,
  LeadActionWithLead,
} from "../types";

export function useLeadActions(leadId?: number) {
  const [actions, setActions] = useState<LeadActionWithLead[]>([]);
  const [tasks, setTasks] = useState<Array<LeadAction & { id: number }>>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (leadId === undefined) {
      const [data, taskData] = await Promise.all([
        getAllLeadActions(),
        getAllLeadActionTasks(),
      ]);
      setActions(data);
      setTasks(taskData);
    } else {
      const data = await getLeadActionsByLeadId(leadId);
      setActions(data);
    }
    setIsLoading(false);
  }, [leadId]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (leadId === undefined) {
        const [data, taskData] = await Promise.all([
          getAllLeadActions(),
          getAllLeadActionTasks(),
        ]);
        if (!cancelled) {
          setActions(data);
          setTasks(taskData);
        }
      } else {
        const data = await getLeadActionsByLeadId(leadId);
        if (!cancelled) setActions(data);
      }
      if (!cancelled) setIsLoading(false);
    };
    void load();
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
    ) => {
      await updateLeadAction(id, data);
      await refresh();
    },
    [refresh],
  );

  const linkAction = useCallback(
    async (input: LinkLeadActionInput) => {
      const id = await linkLeadActionToLead(input);
      await refresh();
      return id;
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
    tasks,
    isLoading,
    refresh,
    addAction,
    editAction,
    linkAction,
    editActionLead,
    removeActionLead,
    removeAction,
    loadActionsForLead,
  };
}
