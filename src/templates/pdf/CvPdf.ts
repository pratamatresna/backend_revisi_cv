import React from "react";
import type { ReactNode } from "react";
import {
  Document,
  Image,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { CV, SectionKey } from "../../types/cv.js";
import {
  labelsFor,
  resolveCvLanguage,
  type CvLabels,
} from "../../utils/language.js";

// Template ditulis tanpa JSX karena build TypeScript di Vercel tidak
// mengompilasi file .tsx pada runtime Express. React.createElement memberi
// hasil render yang sama.
const h = React.createElement;

const styles = StyleSheet.create({
  page: {
    paddingTop: 56.7,
    paddingRight: 56.7,
    paddingBottom: 45,
    paddingLeft: 56.7,
    fontFamily: "Times-Roman",
    fontSize: 11,
    color: "#1f2937",
    lineHeight: 1.35,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 18,
    marginBottom: 4,
  },
  photo: {
    width: 88,
    height: 116,
    objectFit: "cover",
    borderWidth: 1,
    borderColor: "#d1d5db",
  },
  headerInfo: { flex: 1 },
  name: {
    fontFamily: "Times-Bold",
    fontSize: 20,
    lineHeight: 1.15,
    marginBottom: 8,
  },
  contactRow: {
    flexDirection: "row",
    marginBottom: 2,
    fontSize: 10.5,
  },
  contactLabel: { width: 72, fontFamily: "Times-Bold" },
  contactValue: { flex: 1 },
  link: { color: "#1d4ed8", textDecoration: "underline" },
  section: { marginTop: 14 },
  sectionRule: {
    borderTopWidth: 0.6,
    borderTopColor: "#9ca3af",
    marginBottom: 4,
  },
  sectionTitle: {
    fontFamily: "Times-Bold",
    fontSize: 11.5,
    textDecoration: "underline",
    textTransform: "uppercase",
    marginBottom: 5,
    minPresenceAhead: 56,
  },
  paragraph: { textAlign: "justify", marginBottom: 3 },
  entryHeading: {
    fontFamily: "Times-Bold",
    marginTop: 5,
    marginBottom: 1,
  },
  period: {
    fontFamily: "Times-Bold",
    marginBottom: 2,
  },
  bulletRow: {
    flexDirection: "row",
    marginBottom: 1.5,
    paddingLeft: 2,
  },
  bulletMark: { width: 12 },
  bulletText: { flex: 1, textAlign: "justify" },
  labelBold: { fontFamily: "Times-Bold" },
  skillRow: { marginBottom: 2, textAlign: "justify" },
});

function Bullets({ items }: { items: string[] }) {
  return h(
    View,
    null,
    items.map((item, index) =>
      h(
        View,
        { key: `${index}-${item.slice(0, 24)}`, style: styles.bulletRow },
        h(Text, { style: styles.bulletMark }, "\u2022"),
        h(Text, { style: styles.bulletText }, item),
      ),
    ),
  );
}

function ContactValue({ value, link }: { value?: string; link?: string }) {
  if (!value) return null;
  if (link) {
    return h(Link, { src: link, style: styles.link }, value);
  }
  return h(Text, null, value);
}

function ContactRow({ label, children }: { label: string; children?: ReactNode }) {
  return h(
    View,
    { style: styles.contactRow },
    h(Text, { style: styles.contactLabel }, label),
    h(Text, { style: styles.contactValue }, children),
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return h(
    View,
    { style: styles.section },
    h(View, { style: styles.sectionRule }),
    h(Text, { style: styles.sectionTitle }, title),
    children,
  );
}

function renderSection(cv: CV, section: SectionKey, t: CvLabels) {
  if (section === "profil") {
    if (!cv.profil.trim()) return null;
    return h(
      Section,
      { key: "profil", title: t.profile },
      h(Text, { style: styles.paragraph }, cv.profil),
    );
  }

  if (section === "pendidikan") {
    if (cv.pendidikan.length === 0) return null;
    return h(
      Section,
      { key: "pendidikan", title: t.education },
      cv.pendidikan.map((entry) =>
        h(
          View,
          { key: entry.id, wrap: false },
          h(
            Text,
            { style: styles.entryHeading },
            [entry.gelar, entry.tahun].filter(Boolean).join(" | "),
          ),
          entry.institusi
            ? h(Text, { style: styles.paragraph }, entry.institusi)
            : null,
          h(Bullets, { items: entry.poin.map((point) => point.teksAsli) }),
          entry.bidang
            ? h(
                Text,
                { style: styles.paragraph },
                h(Text, { style: styles.labelBold }, t.field),
                ` | ${entry.bidang}`,
              )
            : null,
        ),
      ),
    );
  }

  if (section === "pengalamanKerja") {
    if (cv.pengalamanKerja.length === 0) return null;
    return h(
      Section,
      { key: "pengalamanKerja", title: t.work },
      cv.pengalamanKerja.map((entry) =>
        h(
          View,
          { key: entry.id, wrap: false },
          h(
            Text,
            { style: styles.entryHeading },
            [entry.jabatan, entry.perusahaan, entry.lokasi]
              .filter(Boolean)
              .join(" | "),
          ),
          h(
            Text,
            { style: styles.period },
            [entry.mulai, entry.selesai].filter(Boolean).join(" \u2013 "),
          ),
          h(Bullets, { items: entry.poin.map((point) => point.teksAsli) }),
        ),
      ),
    );
  }

  if (section === "pengalamanOrganisasi") {
    if (cv.pengalamanOrganisasi.length === 0) return null;
    return h(
      Section,
      { key: "pengalamanOrganisasi", title: t.organization },
      cv.pengalamanOrganisasi.map((entry) =>
        h(
          View,
          { key: entry.id, wrap: false },
          h(
            Text,
            { style: styles.entryHeading },
            `${[entry.peran, entry.organisasi].filter(Boolean).join(" | ")} ${[
              entry.mulai,
              entry.selesai,
            ]
              .filter(Boolean)
              .join(" \u2013 ")}`,
          ),
          entry.poin.length > 0
            ? h(Bullets, { items: entry.poin.map((point) => point.teksAsli) })
            : entry.deskripsi
              ? h(Text, { style: styles.paragraph }, entry.deskripsi)
              : null,
        ),
      ),
    );
  }

  if (
    cv.keahlian.bahasa.length === 0 &&
    cv.keahlian.software.length === 0 &&
    cv.keahlian.lainnya.length === 0 &&
    !cv.keahlian.portofolio
  ) {
    return null;
  }

  return h(
    Section,
    { key: "keahlian", title: t.skills },
    cv.keahlian.bahasa.length > 0
      ? h(
          Text,
          { style: styles.skillRow },
          h(Text, { style: styles.labelBold }, `${t.languages}${t.sep}`),
          cv.keahlian.bahasa.join(", "),
        )
      : null,
    cv.keahlian.software.length > 0
      ? h(
          Text,
          { style: styles.skillRow },
          h(Text, { style: styles.labelBold }, `${t.software}${t.sep}`),
          cv.keahlian.software.join(", "),
        )
      : null,
    cv.keahlian.portofolio
      ? h(
          Text,
          { style: styles.skillRow },
          h(Text, { style: styles.labelBold }, `${t.portfolio}${t.sep}`),
          h(
            Link,
            { src: cv.keahlian.portofolio, style: styles.link },
            cv.keahlian.portofolio,
          ),
        )
      : null,
    cv.keahlian.lainnya.length > 0
      ? h(
          Text,
          { style: styles.skillRow },
          h(Text, { style: styles.labelBold }, `${t.others}${t.sep}`),
          cv.keahlian.lainnya.join(" | "),
        )
      : null,
  );
}

export function CvPdf({ cv, order }: { cv: CV; order: SectionKey[] }) {
  const { header } = cv;
  const t = labelsFor(resolveCvLanguage(cv));

  return h(
    Document,
    { title: `CV ${header.nama}`, author: header.nama },
    h(
      Page,
      { size: "A4", style: styles.page, wrap: true },
      h(
        View,
        { style: styles.header },
        header.foto ? h(Image, { src: header.foto, style: styles.photo }) : null,
        h(
          View,
          { style: styles.headerInfo },
          h(Text, { style: styles.name }, header.nama || t.fullName),
          header.kontak
            ? h(ContactRow, { label: t.contact }, header.kontak)
            : null,
          header.email
            ? h(
                ContactRow,
                { label: t.email },
                h(
                  Link,
                  { src: `mailto:${header.email}`, style: styles.link },
                  header.email,
                ),
              )
            : null,
          header.linkedin
            ? h(
                ContactRow,
                { label: t.linkedin },
                h(ContactValue, { value: header.linkedin, link: header.linkedin }),
              )
            : null,
          header.portofolio
            ? h(
                ContactRow,
                { label: t.portfolio },
                h(ContactValue, {
                  value: header.portofolio,
                  link: header.portofolio,
                }),
              )
            : null,
          header.domisili
            ? h(ContactRow, { label: t.location }, header.domisili)
            : null,
        ),
      ),
      order.map((section) => renderSection(cv, section, t)),
    ),
  );
}
