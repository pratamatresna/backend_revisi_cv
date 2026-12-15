import {
  Document,
  Image,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { CV, SectionKey } from "../../types/cv";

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
  return (
    <View>
      {items.map((item, index) => (
        <View key={`${index}-${item.slice(0, 24)}`} style={styles.bulletRow}>
          <Text style={styles.bulletMark}>•</Text>
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function ContactValue({
  value,
  link,
}: {
  value?: string;
  link?: string;
}) {
  if (!value) return null;
  return link ? (
    <Link src={link} style={styles.link}>
      {value}
    </Link>
  ) : (
    <Text>{value}</Text>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionRule} />
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function renderSection(cv: CV, section: SectionKey) {
  if (section === "profil") {
    if (!cv.profil.trim()) return null;
    return (
      <Section key="profil" title="Profil">
        <Text style={styles.paragraph}>{cv.profil}</Text>
      </Section>
    );
  }

  if (section === "pendidikan") {
    if (cv.pendidikan.length === 0) return null;
    return (
      <Section key="pendidikan" title="Pendidikan">
        {cv.pendidikan.map((entry) => (
          <View key={entry.id} wrap={false}>
            <Text style={styles.entryHeading}>
              {[entry.gelar, entry.tahun].filter(Boolean).join(" | ")}
            </Text>
            {entry.institusi ? (
              <Text style={styles.paragraph}>{entry.institusi}</Text>
            ) : null}
            <Bullets items={entry.poin.map((point) => point.teksAsli)} />
            {entry.bidang ? (
              <Text style={styles.paragraph}>
                <Text style={styles.labelBold}>Bidang</Text> | {entry.bidang}
              </Text>
            ) : null}
          </View>
        ))}
      </Section>
    );
  }

  if (section === "pengalamanKerja") {
    if (cv.pengalamanKerja.length === 0) return null;
    return (
      <Section key="pengalamanKerja" title="Pengalaman Kerja">
        {cv.pengalamanKerja.map((entry) => (
          <View key={entry.id} wrap={false}>
            <Text style={styles.entryHeading}>
              {[entry.jabatan, entry.perusahaan, entry.lokasi]
                .filter(Boolean)
                .join(" | ")}
            </Text>
            <Text style={styles.period}>
              {[entry.mulai, entry.selesai].filter(Boolean).join(" – ")}
            </Text>
            <Bullets items={entry.poin.map((point) => point.teksAsli)} />
          </View>
        ))}
      </Section>
    );
  }

  if (section === "pengalamanOrganisasi") {
    if (cv.pengalamanOrganisasi.length === 0) return null;
    return (
      <Section key="pengalamanOrganisasi" title="Pengalaman Organisasi">
        {cv.pengalamanOrganisasi.map((entry) => (
          <View key={entry.id} wrap={false}>
            <Text style={styles.entryHeading}>
              {[entry.peran, entry.organisasi].filter(Boolean).join(" | ")}{" "}
              {[entry.mulai, entry.selesai].filter(Boolean).join(" – ")}
            </Text>
            {entry.poin.length > 0 ? (
              <Bullets items={entry.poin.map((point) => point.teksAsli)} />
            ) : entry.deskripsi ? (
              <Text style={styles.paragraph}>{entry.deskripsi}</Text>
            ) : null}
          </View>
        ))}
      </Section>
    );
  }

  if (cv.keahlian.bahasa.length === 0 &&
      cv.keahlian.software.length === 0 &&
      cv.keahlian.lainnya.length === 0 &&
      !cv.keahlian.portofolio) {
    return null;
  }

  return (
    <Section key="keahlian" title="Keahlian">
      {cv.keahlian.bahasa.length > 0 ? (
        <Text style={styles.skillRow}>
          <Text style={styles.labelBold}>Bahasa : </Text>
          {cv.keahlian.bahasa.join(", ")}
        </Text>
      ) : null}
      {cv.keahlian.software.length > 0 ? (
        <Text style={styles.skillRow}>
          <Text style={styles.labelBold}>Software : </Text>
          {cv.keahlian.software.join(", ")}
        </Text>
      ) : null}
      {cv.keahlian.portofolio ? (
        <Text style={styles.skillRow}>
          <Text style={styles.labelBold}>Portofolio : </Text>
          <Link src={cv.keahlian.portofolio} style={styles.link}>
            {cv.keahlian.portofolio}
          </Link>
        </Text>
      ) : null}
      {cv.keahlian.lainnya.length > 0 ? (
        <Text style={styles.skillRow}>
          <Text style={styles.labelBold}>Lainnya : </Text>
          {cv.keahlian.lainnya.join(" | ")}
        </Text>
      ) : null}
    </Section>
  );
}

export function CvPdf({ cv, order }: { cv: CV; order: SectionKey[] }) {
  const { header } = cv;

  return (
    <Document title={`CV ${header.nama}`} author={header.nama}>
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.header}>
          {header.foto ? <Image src={header.foto} style={styles.photo} /> : null}
          <View style={styles.headerInfo}>
            <Text style={styles.name}>{header.nama || "Nama Lengkap"}</Text>
            {header.kontak ? (
              <View style={styles.contactRow}>
                <Text style={styles.contactLabel}>Kontak</Text>
                <Text style={styles.contactValue}>{header.kontak}</Text>
              </View>
            ) : null}
            {header.email ? (
              <View style={styles.contactRow}>
                <Text style={styles.contactLabel}>Email</Text>
                <Text style={styles.contactValue}>
                  <Link
                    src={`mailto:${header.email}`}
                    style={styles.link}
                  >
                    {header.email}
                  </Link>
                </Text>
              </View>
            ) : null}
            {header.linkedin ? (
              <View style={styles.contactRow}>
                <Text style={styles.contactLabel}>LinkedIn</Text>
                <Text style={styles.contactValue}>
                  <ContactValue
                    value={header.linkedin}
                    link={header.linkedin}
                  />
                </Text>
              </View>
            ) : null}
            {header.portofolio ? (
              <View style={styles.contactRow}>
                <Text style={styles.contactLabel}>Portofolio</Text>
                <Text style={styles.contactValue}>
                  <ContactValue
                    value={header.portofolio}
                    link={header.portofolio}
                  />
                </Text>
              </View>
            ) : null}
            {header.domisili ? (
              <View style={styles.contactRow}>
                <Text style={styles.contactLabel}>Domisili</Text>
                <Text style={styles.contactValue}>{header.domisili}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {order.map((section) => renderSection(cv, section))}
      </Page>
    </Document>
  );
}
