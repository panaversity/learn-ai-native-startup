// Why: the only way an email leaves. Tests replace `send`.
export type Letter = { to: string; subject: string; text: string };

export const mail = {
  async send(env: Env, { to, subject, text }: Letter): Promise<void> {
    await env.EMAIL.send({ from: { email: env.EMAIL_FROM, name: "CloseBook" }, to, subject, text });
  },
};
