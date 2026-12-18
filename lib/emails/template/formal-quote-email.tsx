// lib/emails/template/formal-quote-email.tsx
import * as React from "react";
import {
  Button,
  Column,
  Heading,
  Row,
  Section,
  Text,
} from "react-email";

import { BUSINESS, COLORS } from "../email-config";
import { EmailLayout, emailStyles } from "../email-layout";

export type QuoteLineItem = {
  description: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
};

export interface FormalQuoteEmailProps {
  quoteNumber: number;
  version: number;
  title: string;
  clientName: string;
  jobTitle: string;
  jobAddress?: string;
  lineItems: QuoteLineItem[];
  subtotal: number;
  taxRate: number | null;
  taxAmount: number | null;
  total: number;
  validUntil?: string | null;
  notes?: string | null;
  terms?: string | null;
  viewUrl?: string;
}

const fmtMoney = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(n);

export default function FormalQuoteEmail({
  quoteNumber,
  version,
  title,
  clientName,
  jobTitle,
  jobAddress,
  lineItems,
  subtotal,
  taxRate,
  taxAmount,
  total,
  validUntil,
  notes,
  terms,
  viewUrl,
}: FormalQuoteEmailProps) {
  const firstName = clientName.trim().split(/\s+/)[0] || "there";
  const quoteCode = `Q-${quoteNumber}${version > 1 ? ` (v${version})` : ""}`;
  const taxPct = taxRate != null ? Math.round(taxRate * 100) : 13;

  return (
    <EmailLayout
      preview={`Quote ${quoteCode} for ${jobTitle} — ${fmtMoney(total)}`}
    >
      <Text style={emailStyles.eyebrow}>Quote {quoteCode}</Text>
      <Heading as="h1" style={emailStyles.h1}>
        {title || jobTitle}
      </Heading>
      <Text style={emailStyles.p}>
        Hi {firstName}, here&apos;s the quote we put together for your project.
        Take a look through the breakdown below and let us know if you have any
        questions or want to adjust anything.
      </Text>

      {/* Total highlight box */}
      <Section
        style={{
          backgroundColor: COLORS.surface,
          border: `1px solid ${COLORS.border}`,
          borderLeft: `4px solid ${COLORS.primary}`,
          borderRadius: 10,
          padding: "18px 20px",
          marginBottom: 28,
        }}
      >
        <Row>
          <Column>
            <Text style={emailStyles.label}>Estimated total</Text>
            <Text
              style={{
                margin: 0,
                fontSize: 28,
                lineHeight: "34px",
                fontWeight: 800,
                color: COLORS.heading,
              }}
            >
              {fmtMoney(total)}
            </Text>
          </Column>
          {validUntil && (
            <Column style={{ textAlign: "right", verticalAlign: "bottom" }}>
              <Text style={emailStyles.label}>Valid until</Text>
              <Text style={{ ...emailStyles.value, fontSize: 14 }}>
                {validUntil}
              </Text>
            </Column>
          )}
        </Row>
        {jobAddress && (
          <Text
            style={{
              margin: "12px 0 0",
              paddingTop: 10,
              borderTop: `1px solid ${COLORS.border}`,
              fontSize: 13,
              color: COLORS.body,
            }}
          >
            Job site: <strong style={{ color: COLORS.heading }}>{jobAddress}</strong>
          </Text>
        )}
      </Section>

      {/* Line items */}
      <Text style={{ ...emailStyles.label, marginBottom: 8 }}>Breakdown</Text>
      <Section
        style={{
          borderTop: `1px solid ${COLORS.border}`,
          marginBottom: 24,
        }}
      >
        {lineItems.map((item, idx) => {
          const lineTotal = item.quantity * item.unitPrice;
          const qtyLabel = item.unit
            ? `${item.quantity} ${item.unit}`
            : `× ${item.quantity}`;

          return (
            <Row
              key={`${item.description}-${idx}`}
              style={{
                borderBottom: `1px solid ${COLORS.border}`,
                padding: "12px 0",
              }}
            >
              <Column style={{ verticalAlign: "top", paddingRight: 12 }}>
                <Text
                  style={{
                    margin: 0,
                    fontSize: 15,
                    lineHeight: "22px",
                    fontWeight: 600,
                    color: COLORS.heading,
                  }}
                >
                  {item.description}
                </Text>
                <Text
                  style={{
                    margin: "2px 0 0",
                    fontSize: 12,
                    color: COLORS.muted,
                  }}
                >
                  {qtyLabel} @ {fmtMoney(item.unitPrice)}
                </Text>
              </Column>
              <Column
                style={{
                  width: 110,
                  textAlign: "right",
                  verticalAlign: "top",
                }}
              >
                <Text
                  style={{
                    margin: 0,
                    fontSize: 15,
                    fontWeight: 600,
                    color: COLORS.heading,
                  }}
                >
                  {fmtMoney(lineTotal)}
                </Text>
              </Column>
            </Row>
          );
        })}

        {/* Totals */}
        <Row style={{ padding: "12px 0 4px" }}>
          <Column>
            <Text style={{ margin: 0, fontSize: 14, color: COLORS.body }}>
              Subtotal
            </Text>
          </Column>
          <Column style={{ width: 110, textAlign: "right" }}>
            <Text style={{ margin: 0, fontSize: 14, color: COLORS.heading }}>
              {fmtMoney(subtotal)}
            </Text>
          </Column>
        </Row>

        {taxAmount != null && taxAmount > 0 && (
          <Row style={{ padding: "4px 0 12px" }}>
            <Column>
              <Text style={{ margin: 0, fontSize: 14, color: COLORS.body }}>
                HST ({taxPct}%)
              </Text>
            </Column>
            <Column style={{ width: 110, textAlign: "right" }}>
              <Text style={{ margin: 0, fontSize: 14, color: COLORS.heading }}>
                {fmtMoney(taxAmount)}
              </Text>
            </Column>
          </Row>
        )}

        <Row
          style={{
            borderTop: `2px solid ${COLORS.heading}`,
            padding: "12px 0 0",
          }}
        >
          <Column>
            <Text
              style={{
                margin: 0,
                fontSize: 16,
                fontWeight: 700,
                color: COLORS.heading,
              }}
            >
              Total
            </Text>
          </Column>
          <Column style={{ width: 120, textAlign: "right" }}>
            <Text
              style={{
                margin: 0,
                fontSize: 18,
                fontWeight: 800,
                color: COLORS.primary,
              }}
            >
              {fmtMoney(total)}
            </Text>
          </Column>
        </Row>
      </Section>

      {/* Notes */}
      {notes && (
        <>
          <Text style={emailStyles.label}>Notes</Text>
          <Section
            style={{
              backgroundColor: COLORS.surface,
              borderLeft: `3px solid ${COLORS.primary}`,
              borderRadius: 8,
              padding: "14px 18px",
              margin: "8px 0 24px",
            }}
          >
            <Text
              style={{
                margin: 0,
                fontSize: 14,
                lineHeight: "22px",
                color: COLORS.heading,
                whiteSpace: "pre-wrap",
              }}
            >
              {notes}
            </Text>
          </Section>
        </>
      )}

      {/* Actions */}
      <Section style={{ marginTop: 8 }}>
        <Row>
          {viewUrl ? (
            <>
              <Column style={{ width: "55%", paddingRight: 6 }}>
                <Button
                  href={viewUrl}
                  style={{
                    ...emailStyles.button,
                    display: "block",
                    boxSizing: "border-box",
                  }}
                >
                  View &amp; accept quote
                </Button>
              </Column>
              <Column style={{ width: "45%", paddingLeft: 6 }}>
                <Button
                  href={BUSINESS.phoneHref}
                  style={{
                    ...emailStyles.button,
                    display: "block",
                    boxSizing: "border-box",
                    backgroundColor: COLORS.card,
                    color: COLORS.heading,
                    border: `1px solid ${COLORS.border}`,
                  }}
                >
                  Call us
                </Button>
              </Column>
            </>
          ) : (
            <Column>
              <Button
                href={BUSINESS.phoneHref}
                style={{
                  ...emailStyles.button,
                  display: "block",
                  boxSizing: "border-box",
                }}
              >
                Reply or call {BUSINESS.phone} to approve
              </Button>
            </Column>
          )}
        </Row>
      </Section>

      {/* Terms */}
      {terms && (
        <Text
          style={{
            margin: "24px 0 0",
            paddingTop: 16,
            borderTop: `1px solid ${COLORS.border}`,
            fontSize: 12,
            lineHeight: "18px",
            color: COLORS.muted,
            whiteSpace: "pre-wrap",
          }}
        >
          {terms}
        </Text>
      )}
    </EmailLayout>
  );
}