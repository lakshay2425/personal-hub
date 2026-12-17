import { getDB } from "../db";
import type { LeadTalkingPoint } from "../types";

export type SavedLeadTalkingPoint = LeadTalkingPoint & { id: number };

export async function getLeadTalkingPoints(
  leadId: number,
): Promise<SavedLeadTalkingPoint[]> {
  const database = getDB();
  const talkingPoints = await database.leadTalkingPoints
    .where("leadId")
    .equals(leadId)
    .toArray();

  return talkingPoints
    .map((point) => {
      if (point.id === undefined) {
        throw new Error("Talking point is missing its local ID");
      }
      return { ...point, id: point.id };
    })
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
}

export async function createLeadTalkingPoint(
  leadId: number,
  text: string,
): Promise<number> {
  const normalizedText = text.trim();
  if (!normalizedText) {
    throw new Error("Talking point cannot be empty");
  }

  const database = getDB();
  return database.transaction(
    "rw",
    [database.leads, database.leadTalkingPoints],
    async () => {
      if (!(await database.leads.get(leadId))) {
        throw new Error("Lead not found");
      }

      const now = Date.now();
      const id = await database.leadTalkingPoints.add({
        leadId,
        text: normalizedText,
        createdAt: now,
        updatedAt: now,
      });
      if (typeof id !== "number") {
        throw new Error("Could not save talking point");
      }
      return id;
    },
  );
}

export async function updateLeadTalkingPoint(
  leadId: number,
  talkingPointId: number,
  text: string,
): Promise<void> {
  const normalizedText = text.trim();
  if (!normalizedText) {
    throw new Error("Talking point cannot be empty");
  }

  const database = getDB();
  await database.transaction(
    "rw",
    database.leadTalkingPoints,
    async () => {
      const existing = await database.leadTalkingPoints.get(talkingPointId);
      if (!existing || existing.leadId !== leadId) {
        throw new Error("Talking point not found");
      }

      await database.leadTalkingPoints.update(talkingPointId, {
        text: normalizedText,
        updatedAt: Date.now(),
      });
    },
  );
}

export async function deleteLeadTalkingPoint(
  leadId: number,
  talkingPointId: number,
): Promise<void> {
  const database = getDB();
  await database.transaction(
    "rw",
    database.leadTalkingPoints,
    async () => {
      const existing = await database.leadTalkingPoints.get(talkingPointId);
      if (!existing || existing.leadId !== leadId) {
        throw new Error("Talking point not found");
      }

      await database.leadTalkingPoints.delete(talkingPointId);
    },
  );
}
