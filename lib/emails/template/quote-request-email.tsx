// lib/emails/template/quote-request-email.tsx
import * as React from "react";
import {
  Heading,
  Text,
  Link,
  Section,
  Row,
  Column,
  Button,
} from "react-email";

import {
  BUDGETS,
  DRYWALL_FINISHES,
  MATERIALS,
  PROJECT_TYPES,
  TIMELINES,
  WORK_TYPES,
  type QuoteInput,
} from "@/lib/schemas/quote-schema";

import { BUSINESS, COLORS } from "../email-config";
import { EmailLayout, emailStyles } from "../email-layout";

export interface QuoteRequestEmailProps {
  data: QuoteInput;
  submittedAt: string;
}

const rowStyle = {
  borderBottom: `1px solid ${COLORS.border}`,
  padding: "12px 0",
} satisfies React.CSSProperties;

const pillStyle = {
  display: "inline-block",
  backgroundColor: COLORS.primarySoft,
  color: COLORS.primary,
  borderRadius: 999,
  padding: "6px 14px",
  fontSize: 13,
  fontWeight: 600,
  marginRight: 8,
  marginBottom: 8,
} satisfies React.CSSProperties;

const neutralPillStyle = {
  ...pillStyle,
  backgroundColor: COLORS.surface,
  color: COLORS.heading,
  border: `1px solid ${COLORS.border}`,
} satisfies React.CSSProperties;

function labelOf(
  list: readonly { value: string; label: string }[],
  value?: string,
) {
  if (!value) return undefined;
  return list.find((o) => o.value === value)?.label ?? value;
}

function DetailRow({
  label,
  value,
  href,
}: {
  label: string;
  value?: string;
  href?: string;
}) {
  if (!value) return null;
  return (
    <Row style={rowStyle}>
      <Column style={{ width: 120, verticalAlign: "top" }}>
        <Text style={{ ...emailStyles.label, margin: "3px 0 0" }}>{label}</Text>
      </Column>
      <Column>
        <Text style={emailStyles.value}>
          {href ? (
            <Link
              href={href}
              style={{ color: COLORS.primary, textDecoration: "none" }}
            >
              {value}
            </Link>
          ) : (
            value
          )}
        </Text>
      </Column>
    </Row>
  );
}

function NotesBlock({ label, text }: { label: string; text?: string }) {
  if (!text) return null;
  return (
    <>
      <Text style={emailStyles.label}>{label}</Text>
      <Section
        style={{
          backgroundColor: COLORS.surface,
          borderLeft: `3px solid ${COLORS.primary}`,
          borderRadius: 8,
          padding: "16px 20px",
          margin: "8px 0 24px",
        }}
      >
        <Text
          style={{
            margin: 0,
            fontSize: 15,
            lineHeight: "24px",
            color: COLORS.heading,
            whiteSpace: "pre-wrap",
          }}
        >
          {text}
        </Text>
      </Section>
    </>
  );
}

function buildMeta(data: QuoteInput) {
  const fullName = `${data.firstName} ${data.lastName}`.trim();
  const workLabel = data.workTypes
    .map((w) => labelOf(WORK_TYPES, w))
    .join(" + ");
  const budgetLabel = labelOf(BUDGETS, data.budget);
  const timelineLabel = labelOf(TIMELINES, data.timeline);
  const drywallLabel = data.workTypes.includes("DRYWALL")
    ? labelOf(DRYWALL_FINISHES, data.drywallFinish)
    : undefined;
  const projectTypeLabel = labelOf(PROJECT_TYPES, data.projectType);
  const materialsLabel = labelOf(MATERIALS, data.materials);
  const hasAddress = Boolean(data.address || data.city || data.postalCode);
  const addressLine = hasAddress
    ? [data.address, data.city, data.province, data.postalCode]
        .filter(Boolean)
        .join(", ")
    : undefined;

  return {
    fullName,
    workLabel,
    budgetLabel,
    timelineLabel,
    drywallLabel,
    projectTypeLabel,
    materialsLabel,
    addressLine,
  };
}

// ─────────────────────────────────────────────────────────────
// 1. Customer confirmation email (copy of their request)
// ─────────────────────────────────────────────────────────────

export default function QuoteRequestEmail({
  data,
  submittedAt,
}: QuoteRequestEmailProps) {
  const m = buildMeta(data);

  return (
    <EmailLayout
      preview={`We got your ${m.workLabel.toLowerCase()} quote request, ${data.firstName} — we'll be in touch soon.`}
    >
      <Text style={emailStyles.eyebrow}>Quote request received</Text>
      <Heading as="h1" style={emailStyles.h1}>
        Thanks, {data.firstName} — we got it!
      </Heading>
      <Text style={emailStyles.p}>
        Someone from our crew will look over your project details and reach out
        within 24 hours — usually much sooner. Here&apos;s a copy of what you
        sent over for your records.
      </Text>

      {/* Quick pills */}
      <Text style={{ margin: "0 0 24px" }}>
        <span style={pillStyle}>{m.workLabel}</span>
        {m.budgetLabel && (
          <span style={neutralPillStyle}>{m.budgetLabel}</span>
        )}
      </Text>

      {/* Summary table */}
      <Section
        style={{ borderTop: `1px solid ${COLORS.border}`, marginBottom: 24 }}
      >
        <DetailRow label="Work" value={m.workLabel} />
        <DetailRow label="Drywall finish" value={m.drywallLabel} />
        <DetailRow label="Budget" value={m.budgetLabel} />
        <DetailRow label="Timeline" value={m.timelineLabel} />
        <DetailRow label="Job site" value={m.addressLine} />
        <DetailRow label="Project type" value={m.projectTypeLabel} />
        <DetailRow
          label="Approx. size"
          value={data.approxSqFt ? `${data.approxSqFt} sq ft` : undefined}
        />
        <DetailRow label="Ceiling height" value={data.ceilingHeight} />
        <DetailRow label="Materials" value={m.materialsLabel} />
        <DetailRow label="Company" value={data.companyName} />
      </Section>

      {data.workTypes.includes("FRAMING") && (
        <NotesBlock label="Framing details" text={data.framingDetails} />
      )}
      <NotesBlock label="Additional notes" text={data.details} />

      {/* Warm CTA */}
      <Section
        style={{
          backgroundColor: COLORS.surface,
          borderRadius: 12,
          padding: "20px 24px",
          marginTop: 8,
        }}
      >
        <Text
          style={{
            margin: "0 0 12px",
            fontSize: 15,
            lineHeight: "23px",
            color: COLORS.body,
          }}
        >
          Forgot to mention something or have a quick question? Just reply to
          this email or give us a call anytime.
        </Text>
        <Button href={BUSINESS.phoneHref} style={emailStyles.button}>
          Call {BUSINESS.phone}
        </Button>
      </Section>

      <Text
        style={{
          margin: "28px 0 0",
          fontSize: 12,
          lineHeight: "18px",
          color: COLORS.muted,
          textAlign: "center",
        }}
      >
        Sent {submittedAt} · {BUSINESS.name}
      </Text>
    </EmailLayout>
  );
}

// ─────────────────────────────────────────────────────────────
// 2. Internal lead notification email (sent to you)
// ─────────────────────────────────────────────────────────────

export function QuoteLeadEmail({ data, submittedAt }: QuoteRequestEmailProps) {
  const m = buildMeta(data);
  const telHref = `tel:${data.phone.replace(/[^\d+]/g, "")}`;
  const replyHref = `mailto:${data.email}?subject=${encodeURIComponent(
    `Re: your ${m.workLabel.toLowerCase()} quote request`,
  )}`;
  const mapsHref = m.addressLine
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.addressLine)}`
    : undefined;

  return (
    <EmailLayout
      preview={`New ${m.workLabel} lead (${m.budgetLabel}) from ${m.fullName}`}
    >
      <Text style={emailStyles.eyebrow}>New quote request</Text>
      <Heading as="h1" style={{ ...emailStyles.h1, marginBottom: 20 }}>
        {m.fullName} wants a quote
      </Heading>

      {/* Scannable pills */}
      <Text style={{ margin: "0 0 24px" }}>
        <span style={pillStyle}>{m.workLabel}</span>
        {m.budgetLabel && (
          <span style={neutralPillStyle}>{m.budgetLabel}</span>
        )}
        {m.timelineLabel && (
          <span style={neutralPillStyle}>{m.timelineLabel}</span>
        )}
      </Text>

      {/* Contact info */}
      <Section
        style={{ borderTop: `1px solid ${COLORS.border}`, marginBottom: 24 }}
      >
        <DetailRow label="Name" value={m.fullName} />
        <DetailRow label="Company" value={data.companyName} />
        <DetailRow label="Phone" value={data.phone} href={telHref} />
        <DetailRow
          label="Email"
          value={data.email}
          href={`mailto:${data.email}`}
        />
        <DetailRow label="Job site" value={m.addressLine} href={mapsHref} />
      </Section>

      {/* Project scope */}
      <Text style={{ ...emailStyles.label, marginBottom: 8 }}>
        Project scope
      </Text>
      <Section
        style={{ borderTop: `1px solid ${COLORS.border}`, marginBottom: 24 }}
      >
        <DetailRow label="Work" value={m.workLabel} />
        <DetailRow label="Drywall finish" value={m.drywallLabel} />
        <DetailRow label="Budget" value={m.budgetLabel} />
        <DetailRow label="Timeline" value={m.timelineLabel} />
        <DetailRow label="Project type" value={m.projectTypeLabel} />
        <DetailRow
          label="Approx. size"
          value={data.approxSqFt ? `${data.approxSqFt} sq ft` : undefined}
        />
        <DetailRow label="Ceiling height" value={data.ceilingHeight} />
        <DetailRow label="Materials" value={m.materialsLabel} />
      </Section>

      {data.workTypes.includes("FRAMING") && (
        <NotesBlock label="Framing details" text={data.framingDetails} />
      )}
      <NotesBlock label="Additional notes" text={data.details} />

      {/* Actions */}
      <Section style={{ marginTop: 8 }}>
        <Row>
          <Column style={{ width: "50%", paddingRight: 6 }}>
            <Button
              href={telHref}
              style={{
                ...emailStyles.button,
                display: "block",
                boxSizing: "border-box",
              }}
            >
              Call {data.firstName}
            </Button>
          </Column>
          <Column style={{ width: "50%", paddingLeft: 6 }}>
            <Button
              href={replyHref}
              style={{
                ...emailStyles.button,
                display: "block",
                boxSizing: "border-box",
                backgroundColor: COLORS.card,
                color: COLORS.heading,
                border: `1px solid ${COLORS.border}`,
              }}
            >
              Reply by email
            </Button>
          </Column>
        </Row>
      </Section>

      <Text
        style={{
          margin: "28px 0 0",
          fontSize: 12,
          lineHeight: "18px",
          color: COLORS.muted,
          textAlign: "center",
        }}
      >
        Submitted {submittedAt} via perfectjointdrywall.com
      </Text>
    </EmailLayout>
  );
}