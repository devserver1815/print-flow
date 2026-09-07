import { z } from "zod";
import { getTeamMembers, updateTeamMemberRole } from "../db";
import { adminProcedure, router } from "../_core/trpc";

const roleSchema = z.string().trim().min(2).max(64);

export const teamRouter = router({
  list: adminProcedure.query(() => getTeamMembers()),
  updateRole: adminProcedure
    .input(z.object({ userId: z.number().int().positive(), role: roleSchema }))
    .mutation(({ input }) => updateTeamMemberRole(input.userId, input.role)),
});
