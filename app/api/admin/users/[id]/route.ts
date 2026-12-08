import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { AppError, handle, ok, parseJson, requireApiUser } from "@/lib/api";
import { userUpdateSchema } from "@/lib/validations";
import { hashPassword } from "@/lib/auth/password";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handle<Ctx>(async (req, ctx) => {
  const actor = await requireApiUser(["ADMIN"]);
  const { id } = await ctx.params;
  const input = await parseJson(req, userUpdateSchema);

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new AppError("Pengguna tidak ditemukan.", 404);

  if (actor.id === target.id) {
    if (!input.isActive) {
      throw new AppError("Anda tidak dapat menonaktifkan akun Anda sendiri.", 409);
    }
    if (input.role !== "ADMIN") {
      throw new AppError("Anda tidak dapat menurunkan role akun Anda sendiri.", 409);
    }
  }

  if (target.role === "ADMIN" && (input.role !== "ADMIN" || !input.isActive)) {
    const otherActiveAdmins = await prisma.user.count({
      where: { role: "ADMIN", isActive: true, id: { not: target.id } },
    });
    if (otherActiveAdmins === 0) {
      throw new AppError("Minimal harus ada satu akun Admin yang aktif.", 409);
    }
  }

  if (input.email !== target.email) {
    const emailTaken = await prisma.user.findUnique({ where: { email: input.email } });
    if (emailTaken) throw new AppError("Email sudah digunakan oleh akun lain.", 409);
  }

  const passwordHash = input.password ? await hashPassword(input.password) : undefined;
  const updated = await prisma.user.update({
    where: { id },
    data: {
      name: input.name,
      email: input.email,
      role: input.role,
      isActive: input.isActive,
      ...(passwordHash ? { passwordHash } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  return ok({ data: updated });
});

const toggleSchema = z.object({ isActive: z.boolean() });

export const PATCH = handle<Ctx>(async (req, ctx) => {
  const actor = await requireApiUser(["ADMIN"]);
  const { id } = await ctx.params;
  const { isActive } = await parseJson(req, toggleSchema);

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new AppError("Pengguna tidak ditemukan.", 404);

  if (actor.id === target.id && !isActive) {
    throw new AppError("Anda tidak dapat menonaktifkan akun Anda sendiri.", 409);
  }

  if (target.role === "ADMIN" && !isActive) {
    const otherActiveAdmins = await prisma.user.count({
      where: { role: "ADMIN", isActive: true, id: { not: target.id } },
    });
    if (otherActiveAdmins === 0) {
      throw new AppError("Minimal harus ada satu akun Admin yang aktif.", 409);
    }
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { isActive },
    select: { id: true, isActive: true },
  });

  return ok({ data: updated });
});
