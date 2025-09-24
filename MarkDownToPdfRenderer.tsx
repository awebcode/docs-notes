import {
  pdf,
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
  Link,
} from "@react-pdf/renderer";
import React from "react";
import { unified } from "unified";
import remarkParse from "remark-parse";
import type { CallDetails } from "@/lib/types/calls.types";
import {
  calculateReadableDuration,
  formatDateAsLocal,
  normalizePdfFilename,
} from "@/lib/utils";
import remarkGfm from "remark-gfm";
import remarkEmoji from "remark-emoji";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import {
  preprocessAnalysis,
  removeAliasesWithScores,
} from "@/lib/call-details-pdf-utils";

// Tailwind-inspired colors
const colors = {
  textPrimary: "#333333",
  blueLink: "#2563eb",
  grayMuted: "#6b7280",
  black: "#000",
  codeBackground: "#f3f4f6",
  tableHeaderBg: "#f9fafb",
  tableBorder: "#d1d5db",
};

// Styles for PDF
const styles = StyleSheet.create({
  page: {
    padding: 24,
    fontSize: 12,
    fontFamily: "Helvetica",
    color: colors.textPrimary,
    lineHeight: 1.5,
  },
  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    padding: 16,
    backgroundColor: "#f9fafb", // Gradient will be handled via decoration
    borderBottomWidth: 0.5,
    borderBottomColor: colors.tableBorder,
  },
  logoImage: {
    height: 60,
    marginRight: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: "Helvetica",
    color: colors.black,
    textAlign: "center",
    marginBottom: 4,
  },
  pdfTitle: {
    fontSize: 12,
    fontWeight: "bold",
    fontFamily: "Helvetica",
  },
  section: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "bold",
    fontFamily: "Helvetica",
    marginBottom: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.tableBorder,
    paddingBottom: 3,
  },
  label: {
    fontWeight: "bold",
    fontFamily: "Helvetica",
  },
  textMuted: {
    color: colors.grayMuted,
  },
  paragraph: {
    marginBottom: 3,
  },
  heading2: {
    fontSize: 16,
    fontWeight: "bold",
    fontFamily: "Helvetica",
    marginBottom: 4,
  },
  heading3: {
    fontSize: 14,
    fontWeight: "bold",
    fontFamily: "Helvetica",
    marginTop: 4,
    marginBottom: 4,
  },
  listContainer: {
    marginBottom: 4,
    paddingLeft: 8,
  },
  listItemContainer: {
    flexDirection: "row",
    marginBottom: 1.5,
  },
  listBullet: {
    width: 10,
    fontFamily: "Helvetica",
    marginRight: 1.5,
  },
  listContent: {
    flex: 1,
  },
  nestedListContainer: {
    paddingLeft: 8,
    marginTop: 1.5,
  },
  strong: {
    fontWeight: "bold",
    fontFamily: "Helvetica",
  },
  link: {
    color: colors.blueLink,
    textDecoration: "underline",
  },
  table: {
    width: "100%",
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: colors.tableBorder,
    marginBottom: 12,
  },
  tableRow: {
    flexDirection: "row",
    minHeight: 20,
  },
  tableCell: {
    flex: 1,
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: colors.tableBorder,
    padding: 6,
    fontSize: 10,
    fontFamily: "Helvetica",
    textAlign: "left",
  },
  tableCellHeader: {
    flex: 1,
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: colors.tableBorder,
    padding: 6,
    fontSize: 10,
    fontWeight: "bold",
    fontFamily: "Helvetica",
    backgroundColor: colors.tableHeaderBg,
    textAlign: "left",
  },
  codeBlock: {
    fontFamily: "Helvetica",
    fontSize: 10,
    backgroundColor: colors.codeBackground,
    padding: 10,
    marginBottom: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.tableBorder,
  },
  inlineCode: {
    fontFamily: "Helvetica",
    fontSize: 10,
    backgroundColor: colors.codeBackground,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 3,
  },
  footer: {
    fontSize: 10,
    fontFamily: "Helvetica",
    color: colors.grayMuted,
    textAlign: "center",
    marginTop: "auto",
    position: "absolute",
    bottom: 12,
    left: "45%",
    transform: "translateX(-50%)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  },
});

// Recursive markdown AST renderer with improved list handling
const renderMarkdownNode = (node: any, key = 0, isHeaderRow = false): React.ReactNode => {
  const { type, children, value, depth, ordered } = node;

  switch (type) {
    case "root":
      return children.map((child: any, i: number) => renderMarkdownNode(child, i));

    case "paragraph":
      return (
        <Text key={key} style={styles.paragraph}>
          {children.map((child: any, i: number) => renderMarkdownNode(child, i))}
        </Text>
      );

    case "heading":
      if (depth === 2) {
        return (
          <Text key={key} style={styles.heading2}>
            {children.map((child: any, i: number) => renderMarkdownNode(child, i))}
          </Text>
        );
      }
      if (depth === 3) {
        return (
          <Text key={key} style={styles.heading3}>
            {children.map((child: any, i: number) => renderMarkdownNode(child, i))}
          </Text>
        );
      }
      return (
        <Text key={key} style={{ fontWeight: "bold", fontFamily: "Helvetica" }}>
          {children.map((child: any, i: number) => renderMarkdownNode(child, i))}
        </Text>
      );

    case "text":
      return <Text key={key}>{value}</Text>;

    case "strong":
      return (
        <Text key={key} style={styles.strong}>
          {children.map((child: any, i: number) => renderMarkdownNode(child, i))}
        </Text>
      );

    case "emphasis":
      return (
        <Text key={key} style={{ fontStyle: "italic" }}>
          {children.map((child: any, i: number) => renderMarkdownNode(child, i))}
        </Text>
      );

    case "list":
      return (
        <View key={key} style={styles.listContainer}>
          {children.map((item: any, i: number) => renderMarkdownNode(item, i, ordered))}
        </View>
      );

    case "listItem":
      return (
        <View key={key} style={styles.listItemContainer}>
          <Text style={styles.listBullet}>
            {ordered
              ? `${children.findIndex((c: any) => c.type === "paragraph") + 1}.`
              : "•"}
          </Text>
          <View style={styles.listContent}>
            {children.map((child: any, i: number) =>
              child.type === "list" ? (
                <View key={i} style={styles.nestedListContainer}>
                  {renderMarkdownNode(child, i)}
                </View>
              ) : (
                renderMarkdownNode(child, i)
              )
            )}
          </View>
        </View>
      );

    case "link":
      return (
        <Text key={key} style={styles.link}>
          {children.map((child: any, i: number) => renderMarkdownNode(child, i))}
        </Text>
      );

    case "table":
      return (
        <View key={key} style={styles.table}>
          {children.map((child: any, i: number) => renderMarkdownNode(child, i, i === 0))}
        </View>
      );

    case "tableRow":
      return (
        <View key={key} style={styles.tableRow}>
          {children.map((child: any, i: number) =>
            renderMarkdownNode(child, i, isHeaderRow)
          )}
        </View>
      );

    case "tableCell":
      return (
        <Text key={key} style={isHeaderRow ? styles.tableCellHeader : styles.tableCell}>
          {children.map((child: any, i: number) => renderMarkdownNode(child, i))}
        </Text>
      );

    case "code":
      if (node.lang) {
        return (
          <Text key={key} style={styles.codeBlock}>
            {value}
          </Text>
        );
      } else {
        return (
          <Text key={key} style={styles.inlineCode}>
            {value}
          </Text>
        );
      }
    case "blockquote":
      return (
        <View
          key={key}
          style={{
            borderLeftWidth: 4,
            borderLeftColor: "#ccc",
            paddingLeft: 8,
            marginBottom: 8,
          }}
        >
          {children.map((child: any, i: number) => renderMarkdownNode(child, i))}
        </View>
      );

    case "image":
      return (
        <Image
          key={key}
          src={node.url}
          style={{ width: "100%", height: "auto", marginBottom: 8, borderRadius: 4 }}
        />
      );

    default:
      return null;
  }
};

// Render call details section
const renderCallDetailsSection = (callDetails: CallDetails) => {
  return (
    <View style={styles.section} key="call-details-section">
      <Text style={styles.sectionTitle}>Call Information</Text>
      <View style={{ marginBottom: 8 }}>
        <Text>
          <Text style={styles.label}>Name: </Text>
          {callDetails?.title || "N/A"}
        </Text>
        <Text>
          <Text style={styles.label}>Type: </Text>
          {(callDetails?.callType || "").replace(/_/g, " ")}
        </Text>
        <Text>
          <Text style={styles.label}>Duration: </Text>
          {calculateReadableDuration(callDetails?.duration || "N/A")}
        </Text>
        <Text>
          <Text style={styles.label}>Weighted Score: </Text>
          {callDetails?.weighted_average_score || "N/A"}
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Agent Information</Text>
      <View>
        <Text>
          <Text style={styles.label}>Name: </Text>
          {callDetails?.agent?.fullName || "N/A"}
        </Text>
        <Text>
          <Text style={styles.label}>Email: </Text>
          {callDetails?.agent?.email || "N/A"}
        </Text>
      </View>
    </View>
  );
};

// Logo URL (replace with your actual logo path or base64 string)
const logoUrl = "/call-connect-logo.png";

// PDF Document component
const CallAnalysisPdfDocument = ({
  callDetails,
  markdown,
}: {
  callDetails: CallDetails;
  markdown: string;
}) => {
  const ast = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkEmoji)
    .use(rehypeSanitize)
    .use(rehypeStringify)
    .parse(markdown || "");

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Logo + Title header */}
        <View style={styles.header}>
          <Image style={styles.logoImage} src={logoUrl} />
          <View style={{ flex: 1, alignItems: "flex-end" }}>
            <Text style={styles.title}>Call Analysis Report</Text>
            <Text style={styles.textMuted}>
              {formatDateAsLocal(new Date().toISOString())}
            </Text>
          </View>
        </View>

        {/* Call Details Section */}
        {renderCallDetailsSection(callDetails)}

        {/* Markdown Analysis Section */}
        <Text style={styles.sectionTitle}>Call Analysis</Text>
        <View>{renderMarkdownNode(ast)}</View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text
            style={{
              ...styles.textMuted,
              fontSize: 12,
              textAlign: "center",
            }}
          >
            Powered by Call Connect
          </Text>
          <Text
            style={{
              ...styles.textMuted,
              fontSize: 10,
              textAlign: "center",
            }}
          >
            © {new Date().getFullYear()}{" "}
            <Link
              style={{ color: "#D62027", fontWeight: "bold" }}
              href={`${window.location.origin}`}
            >
              Call Connect
            </Link>
            . All rights reserved.
          </Text>
        </View>
      </Page>
    </Document>
  );
};

/**
 * Generate PDF from callDetails and markdown content
 * @param callDetails - structured call info object
 * @param markdown - markdown string content for analysis section
 * @param shouldOnlyGenerate - if true, return Blob without triggering download
 * @returns Promise<Blob> - the generated PDF as a Blob
 */
export const generatePdfFromCallDetailsAndMarkdown = async (
  callDetails: CallDetails,
  markdown: string,
  shouldOnlyGenerate: boolean = false
): Promise<Blob> => {
  const filteredMarkdown = removeAliasesWithScores(preprocessAnalysis(markdown));
  const doc = (
    <CallAnalysisPdfDocument callDetails={callDetails} markdown={filteredMarkdown} />
  );
  const asPdf = pdf(doc);
  const blob = await asPdf.toBlob();

  if (!shouldOnlyGenerate) {
    const filename = normalizePdfFilename(callDetails?.title);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return blob;
};
