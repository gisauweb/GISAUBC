import { escapeHtml } from "./escapeHtml.js";
import { CREAM, FONT } from "./welcomeMembershipHtml.js";

export const REFUND_EMAIL = "finance.gisau@gmail.com";
const APP_URL = "https://gisaubc.com/app";

export type PaymentMethod = "free" | "interac" | "cash";

export type RegistrationContent = {
  firstName: string;
  eventTitle: string;
  eventDate: Date;
  location: string;
  amountDue: string;
  paymentMethod: PaymentMethod;
};

export type CancellationContent = {
  firstName: string;
  eventTitle: string;
  eventDate: Date;
  amountDue: string;
  refundNeeded: boolean;
};

const e = escapeHtml;

const formatDate = (date: Date): string =>
  date.toLocaleString("en-CA", {
    timeZone: "America/Vancouver",
    dateStyle: "full",
    timeStyle: "short",
  });

export const paymentLine = (paymentMethod: PaymentMethod, amountDue: string): string => {
  if (paymentMethod === "free") return "This event is free.";
  if (paymentMethod === "interac")
    return `We've received your payment screenshot for $${amountDue}. Our finance team will verify it.`;
  return `Please bring $${amountDue} in cash to the door.`;
};

const p = (html: string): string => `<p style="margin:0 0 14px;">${html}</p>`;

const page = (logoUrl: string, heading: string, body: string): string => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>${e(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F5F5;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F5F5F5;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;max-width:600px;background-color:${CREAM};border-radius:16px;">
          <tr>
            <td align="center" bgcolor="#6B1C20" style="background-color:#6B1C20;padding:32px 24px 30px;">
              <img src="${e(logoUrl)}" alt="GISAU logo" width="84" height="84" style="display:block;width:84px;height:84px;margin:0 auto 16px;border:0;border-radius:50%;outline:none;" />
              <h1 style="margin:0;font-family:${FONT};font-size:28px;line-height:1.25;font-weight:700;color:#FFFFFF;">${e(heading)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 36px 12px;font-family:${FONT};font-size:15px;line-height:1.7;color:#3A1F1F;">${body}</td>
          </tr>
          <tr>
            <td align="center" style="padding:16px 36px 32px;font-family:${FONT};font-size:11px;line-height:1.5;color:#9A9A9A;">GISAU</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

export const registrationEmail = (input: RegistrationContent, logoUrl: string) => {
  const body = [
    p(`Hi ${e(input.firstName)},`),
    p(`You're registered for <strong>${e(input.eventTitle)}</strong>.`),
    p(`<strong>When:</strong> ${e(formatDate(input.eventDate))}<br /><strong>Where:</strong> ${e(input.location)}`),
    p(e(paymentLine(input.paymentMethod, input.amountDue))),
    p(`To view or cancel your signup, go to <a href="${APP_URL}" style="color:#6B1C20;">${APP_URL}</a>.`),
    p("Warm regards,<br /><strong>GISAU</strong>"),
  ].join("\n");
  const when = formatDate(input.eventDate);
  const text = [
    `Hi ${input.firstName},`,
    "",
    `You're registered for ${input.eventTitle}.`,
    `When: ${when}`,
    `Where: ${input.location}`,
    "",
    paymentLine(input.paymentMethod, input.amountDue),
    "",
    `To view or cancel your signup, go to ${APP_URL}`,
    "",
    "Warm regards,",
    "GISAU",
  ].join("\n");
  return {
    subject: `You're registered for ${input.eventTitle}`,
    html: page(logoUrl, "You're registered!", body),
    text,
  };
};

export const cancellationEmail = (input: CancellationContent, logoUrl: string) => {
  const refund = input.refundNeeded
    ? ` <strong>To get your refund of $${e(input.amountDue)}, email ${REFUND_EMAIL}</strong> with your full name and the event name. Refunds are not sent automatically.`
    : " Nothing else to do.";
  const body = [
    p(`Hi ${e(input.firstName)},`),
    p(`Your signup for <strong>${e(input.eventTitle)}</strong> is cancelled.${refund}`),
    p(`<strong>When:</strong> ${e(formatDate(input.eventDate))}`),
    p("Warm regards,<br /><strong>GISAU</strong>"),
  ].join("\n");
  const textRefund = input.refundNeeded
    ? `To get your refund of $${input.amountDue}, email ${REFUND_EMAIL} with your full name and the event name. Refunds are not sent automatically.`
    : "Nothing else to do.";
  const text = [
    `Hi ${input.firstName},`,
    "",
    `Your signup for ${input.eventTitle} is cancelled. ${textRefund}`,
    `When: ${formatDate(input.eventDate)}`,
    "",
    "Warm regards,",
    "GISAU",
  ].join("\n");
  return {
    subject: `Your signup for ${input.eventTitle} is cancelled`,
    html: page(logoUrl, "Signup cancelled", body),
    text,
  };
};
