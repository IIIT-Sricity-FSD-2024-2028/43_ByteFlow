import { Injectable, Logger } from "@nestjs/common";

/**
 * Password-reset delivery (Feature 1).
 *
 * SMTP is optional at boot: when SMTP_HOST / SMTP_USER / SMTP_PASS are not
 * configured the service reports `configured = false` and callers must NOT
 * pretend a message was delivered. In development the code is then printed in
 * the backend terminal (`delivery: "console"`), never in the API response; in
 * production it returns `delivery: "unconfigured"` and logs an operator warning, because
 * shipping an unreachable reset flow silently would lock users out.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger("MailService");
  private transporter: any = null;
  private readonly from: string;

  /** True when NODE_ENV is not "production" (dev convenience only). */
  readonly devMode: boolean = process.env.NODE_ENV !== "production";

  /** True when a usable SMTP transport is configured. */
  readonly configured: boolean;

  constructor() {
    const host = (process.env.SMTP_HOST || "").trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const user = (process.env.SMTP_USER || "").trim();
    const pass = process.env.SMTP_PASS || "";
    this.from =
      (process.env.SMTP_FROM || "").trim() ||
      user ||
      "ByteFlow <no-reply@byteflow.local>";

    if (!host || !user || !pass) {
      this.configured = false;
      this.logger.warn(
        "SMTP is not configured (SMTP_HOST/SMTP_USER/SMTP_PASS) — password " +
          "reset emails cannot be delivered. Configure SMTP for production.",
      );
      return;
    }

    try {
      // Lazy require keeps the backend bootable even when the optional
      // transport dependency is not installed (e.g. minimal deployments).
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const nodemailer = require("nodemailer");
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      this.configured = true;
      this.logger.log(`SMTP delivery enabled via ${host}:${port}`);
    } catch (error: any) {
      this.configured = false;
      this.logger.error(
        `SMTP configured but transport could not be created: ${error?.message || error}. ` +
          "Install the 'nodemailer' dependency or fix the SMTP settings.",
      );
    }
  }

  /** Development only: show the code to whoever runs the server. */
  printCodeInTerminal(account: string, code: string): void {
    if (!this.devMode) return;
    // stdout, not the Logger: the Logger also writes to the log files.
    process.stdout.write(
      `\n[password reset] ${account}: code ${code} (valid for 15 minutes)\n\n`,
    );
  }

  /**
   * Send a password-reset code. Returns true only when the message was
   * accepted by the transport — never a guessed success.
   */
  async sendPasswordResetCode(
    to: string,
    code: string,
    name?: string,
  ): Promise<boolean> {
    if (!this.transporter) {
      this.logger.warn(
        `No SMTP transport — reset code for ${to || "(unknown)"} was NOT emailed.`,
      );
      return false;
    }
    if (!to) {
      this.logger.warn("Account has no email address; cannot deliver reset code.");
      return false;
    }

    const greeting = name ? `Hello ${name},` : "Hello,";
    const text = [
      greeting,
      "",
      `Your ByteFlow password reset code is: ${code}`,
      "",
      "This code expires in 15 minutes and can be used only once.",
      "If you did not request a password reset, you can ignore this email.",
      "",
      "— ByteFlow",
    ].join("\n");

    try {
      await this.transporter.sendMail({
        from: this.from,
        to,
        subject: "ByteFlow password reset code",
        text,
      });
      return true;
    } catch (error: any) {
      this.logger.error(
        `Failed to send password reset email to ${to}: ${error?.message || error}`,
      );
      return false;
    }
  }
}
