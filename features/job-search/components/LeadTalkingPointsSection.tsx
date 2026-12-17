"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  createLeadTalkingPoint,
  deleteLeadTalkingPoint,
  getLeadTalkingPoints,
  updateLeadTalkingPoint,
} from "../repositories/leadTalkingPointsRepository";
import type { SavedLeadTalkingPoint } from "../repositories/leadTalkingPointsRepository";

export function LeadTalkingPointsSection({ leadId }: { leadId: number }) {
  const [talkingPoints, setTalkingPoints] = useState<SavedLeadTalkingPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPoint, setEditingPoint] =
    useState<SavedLeadTalkingPoint | null>(null);
  const [draftText, setDraftText] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingPoint, setDeletingPoint] =
    useState<SavedLeadTalkingPoint | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const refresh = useCallback(async () => {
    const points = await getLeadTalkingPoints(leadId);
    setTalkingPoints(points);
    setIsLoading(false);
  }, [leadId]);

  useEffect(() => {
    let cancelled = false;

    void getLeadTalkingPoints(leadId)
      .then((points) => {
        if (!cancelled) {
          setTalkingPoints(points);
          setIsLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setIsLoading(false);
          toast.error(
            error instanceof Error
              ? `Could not load talking points: ${error.message}`
              : "Could not load talking points",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [leadId]);

  const openNewForm = () => {
    setEditingPoint(null);
    setDraftText("");
    setFormError("");
    setIsFormOpen(true);
  };

  const openEditForm = (point: SavedLeadTalkingPoint) => {
    setEditingPoint(point);
    setDraftText(point.text);
    setFormError("");
    setIsFormOpen(true);
  };

  const closeForm = () => {
    if (isSaving) return;
    setIsFormOpen(false);
    setEditingPoint(null);
    setDraftText("");
    setFormError("");
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draftText.trim();
    if (!text) {
      setFormError("Enter a talking point.");
      return;
    }

    setIsSaving(true);
    try {
      if (editingPoint) {
        await updateLeadTalkingPoint(leadId, editingPoint.id, text);
        toast.success("Talking point updated");
      } else {
        await createLeadTalkingPoint(leadId, text);
        toast.success("Talking point added");
      }
      await refresh();
      setIsFormOpen(false);
      setEditingPoint(null);
      setDraftText("");
      setFormError("");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save talking point",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingPoint) return;
    setIsDeleting(true);
    try {
      await deleteLeadTalkingPoint(leadId, deletingPoint.id);
      await refresh();
      setDeletingPoint(null);
      toast.success("Talking point deleted");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not delete talking point",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Talking points
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Keep useful conversation topics for this lead.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          disabled={isFormOpen}
          className="shrink-0 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Add talking point
        </button>
      </div>

      {isFormOpen ? (
        <form
          onSubmit={(event) => void handleSave(event)}
          className="mb-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700"
        >
          <label
            htmlFor={`talking-point-${leadId}`}
            className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            Topic
          </label>
          <textarea
            id={`talking-point-${leadId}`}
            value={draftText}
            onChange={(event) => {
              setDraftText(event.target.value);
              setFormError("");
            }}
            rows={3}
            required
            autoFocus
            placeholder="A topic you may want to discuss with this lead"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-500/20 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder:text-zinc-500"
          />
          {formError ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {formError}
            </p>
          ) : null}
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={closeForm}
              disabled={isSaving}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
            >
              {isSaving
                ? "Saving..."
                : editingPoint
                  ? "Save changes"
                  : "Add talking point"}
            </button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Loading talking points...
        </p>
      ) : talkingPoints.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          No talking points yet. Add a topic to prepare for your next
          conversation.
        </p>
      ) : (
        <ul className="space-y-2">
          {talkingPoints.map((point) => (
            <li
              key={point.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700"
            >
              <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm text-zinc-800 dark:text-zinc-200">
                {point.text}
              </p>
              <div className="flex shrink-0 gap-3">
                <button
                  type="button"
                  onClick={() => openEditForm(point)}
                  disabled={isFormOpen}
                  className="text-xs font-medium text-zinc-600 hover:underline disabled:opacity-50 dark:text-zinc-400"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingPoint(point)}
                  className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        isOpen={deletingPoint !== null}
        onClose={() => {
          if (!isDeleting) setDeletingPoint(null);
        }}
        onConfirm={() => void handleDelete()}
        title="Delete talking point"
        message={`Delete "${deletingPoint?.text ?? ""}"? This cannot be undone.`}
        isLoading={isDeleting}
        loadingLabel="Deleting..."
      />
    </section>
  );
}
