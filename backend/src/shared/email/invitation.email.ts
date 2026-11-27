import nodemailer from "nodemailer";
import { getEnv } from "../../config/env.ts";

export interface InvitationEmailInput {
  to: string;
  workspaceName: string;
  inviterName: string;
  roleCode: string;
  expiresAt: Date;
  link: string;
  temporaryPassword: string;
}

const buildMessage = (input: InvitationEmailInput) => ({
  to: input.to,
  subject: `You are invited to ${input.workspaceName}`,
  text: [
    `${input.inviterName} invited you to join ${input.workspaceName} as ${input.roleCode}.`,
    "",
    `Accept your invitation: ${input.link}`,
    `Temporary password: ${input.temporaryPassword}`,
    "",
    `This invitation expires at ${input.expiresAt.toISOString()}.`,
    "The temporary password works only with this invitation. Set a new password when you activate.",
  ].join("\n"),
});

export const sendInvitationEmail = async (input: InvitationEmailInput): Promise<void> => {
  const env = getEnv();
  const message = buildMessage(input);

  if (!env.SMTP_USER || !env.SMTP_PASSWORD) {
    if (env.NODE_ENV === "production") {
      throw new Error("Email delivery is not configured");
    }
    console.info("[invitation email] dev fallback", {
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
    return;
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
  });

  await transporter.sendMail({
    from: env.EMAIL_FROM ?? `Vynzo <${env.SMTP_USER}>`,
    ...message,
  });
};
