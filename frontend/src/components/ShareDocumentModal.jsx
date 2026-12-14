import React, { useState, useEffect } from "react";
import { Mail, Share2, Copy, Check, ExternalLink, X, ShieldCheck, Download, Paperclip, Globe } from "lucide-react";

export function ShareDocumentModal({ isOpen, document: doc, onClose, onStatusUpdate }) {
  const [copied, setCopied] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [publicBaseUrl, setPublicBaseUrl] = useState(null);
  const [tunnelStatus, setTunnelStatus] = useState("starting");
  const [downloadNotice, setDownloadNotice] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (doc) {
      setRecipientEmail(doc.recipient_email || doc.received_by || "production@nysabiomed.com");
      setCopied(false);
      setDownloadNotice("");
    }
  }, [doc]);

  useEffect(() => {
    if (!isOpen) return;

    // If user already opened via a public domain (e.g. trycloudflare.com), use it directly
    const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (!isLocal) {
      setPublicBaseUrl(window.location.origin);
      setTunnelStatus("ready");
      return;
    }

    let cancelled = false;
    let pollTimer = null;

    const fetchTunnel = async () => {
      try {
        const res = await fetch("/api/v1/system/network-info");
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;

        if (data?.publicUrl) {
          setPublicBaseUrl(data.publicUrl);
          setTunnelStatus("ready");
        } else {
          setTunnelStatus(data?.tunnelStatus || "starting");
          pollTimer = setTimeout(fetchTunnel, 1500);
        }
      } catch (e) {
        if (!cancelled) {
          setTunnelStatus("starting");
          pollTimer = setTimeout(fetchTunnel, 2000);
        }
      }
    };

    fetchTunnel();
    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [isOpen]);

  if (!isOpen || !doc) return null;

  const baseOrigin = publicBaseUrl || window.location.origin;
  const directLink = `${baseOrigin}/?docId=${doc.id}`;
  const pdfPath = doc.stamped_file_path || doc.file_path || "";
  const pdfUrl = pdfPath ? `/${pdfPath.replace(/^\/+/, "")}` : "/bmr.pdf";
  const safeBatch = (doc.batch_number || doc.document_type || "Document").replace(/[^a-zA-Z0-9_-]/g, "_");
  const pdfFileName = `${doc.issuance_number || "Controlled"}_${safeBatch}.pdf`;

  const subject = `[CONTROLLED ISSUANCE] ${doc.document_type || "BMR"} Issued: Batch ${doc.batch_number} (${doc.issuance_number})`;
  const emailBody = `Dear Production Team,

Quality Assurance has officially issued the following controlled document:

• Document Type: ${doc.document_type || "BMR"}
• Batch Number: ${doc.batch_number}
• Issuance Number: ${doc.issuance_number}
• Mfg Date: ${doc.mfg_date || "N/A"}
• Expiry Date: ${doc.expiry_date || "N/A"}
• Issued By: ${doc.issued_by || "Dr. Rajesh Sharma (QA Lead)"}

To view and print the authorized controlled copy from ANY device or network, open this secure link:
${directLink}

--------------------------------------------------
CONFIDENTIALITY & GMP COMPLIANCE NOTICE:
This is a controlled pharmaceutical document governed by 21 CFR Part 11 / WHO-GMP regulations. Authorized for one-time controlled print only. Do not duplicate or forward.

Regards,
Quality Assurance Division
Nysa Biomed Pvt. Ltd.`;

  const triggerPdfDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch(pdfUrl);
      if (!res.ok) throw new Error("Failed to fetch edited PDF");
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = window.document.createElement("a");
      a.href = blobUrl;
      a.download = pdfFileName;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      setDownloadNotice(`Downloaded "${pdfFileName}" — optional PDF copy saved if you also want to attach it.`);
      return blob;
    } catch (err) {
      setDownloadNotice("Could not download PDF automatically. Check backend connection.");
      return null;
    } finally {
      setDownloading(false);
    }
  };

  // 1. Compose Directly in Gmail Web with Public Cloudflare Link
  const handleOpenGmail = () => {
    const encodedTo = encodeURIComponent(recipientEmail.trim());
    const encodedSubject = encodeURIComponent(subject);
    const encodedBody = encodeURIComponent(emailBody);
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodedTo}&su=${encodedSubject}&body=${encodedBody}`;
    window.open(gmailUrl, "_blank", "noopener,noreferrer");
    if (onStatusUpdate) onStatusUpdate(doc.id, "SENT");
  };

  // 2. Compose in Outlook Web
  const handleOpenOutlook = () => {
    const encodedTo = encodeURIComponent(recipientEmail.trim());
    const encodedSubject = encodeURIComponent(subject);
    const encodedBody = encodeURIComponent(emailBody);
    const outlookUrl = `https://outlook.office.com/mail/deeplink/compose?to=${encodedTo}&subject=${encodedSubject}&body=${encodedBody}`;
    window.open(outlookUrl, "_blank", "noopener,noreferrer");
    if (onStatusUpdate) onStatusUpdate(doc.id, "SENT");
  };

  // 3. System Default Mail (mailto:)
  const handleOpenSystemMail = () => {
    const encodedSubject = encodeURIComponent(subject);
    const encodedBody = encodeURIComponent(emailBody);
    const mailtoUrl = `mailto:${recipientEmail.trim()}?subject=${encodedSubject}&body=${encodedBody}`;
    window.location.href = mailtoUrl;
    if (onStatusUpdate) onStatusUpdate(doc.id, "SENT");
  };

  // 4. Native Share Sheet WITH Actual PDF File Attachment (when OS/Browser supports File Share)
  const handleNativeShareSheet = async () => {
    if (!navigator.share) {
      handleOpenGmail();
      return;
    }
    try {
      const res = await fetch(pdfUrl);
      const blob = await res.blob();
      const file = new File([blob], pdfFileName, { type: "application/pdf" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: subject,
          text: `Controlled ${doc.document_type} ${doc.issuance_number} for Batch ${doc.batch_number}\nSecure Link: ${directLink}`,
          files: [file],
        });
      } else {
        await navigator.share({
          title: subject,
          text: `Controlled ${doc.document_type} ${doc.issuance_number} for Batch ${doc.batch_number}`,
          url: directLink,
        });
      }
      if (onStatusUpdate) onStatusUpdate(doc.id, "SENT");
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error("Native share failed:", err);
      }
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(directLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const supportsNativeShare = typeof navigator !== "undefined" && !!navigator.share;
  const isTunnelReady = !!publicBaseUrl;

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      zIndex: 200,
      background: "rgba(15, 23, 42, 0.65)",
      backdropFilter: "blur(6px)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      padding: "1rem",
      animation: "fadeIn 0.2s ease"
    }}>
      <div style={{
        background: "#FFFFFF",
        borderRadius: "16px",
        width: "100%",
        maxWidth: "520px",
        maxHeight: "92vh",
        overflowY: "auto",
        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
        border: "1px solid #E2E8F0"
      }}>
        {/* Modal Header */}
        <div style={{
          background: "linear-gradient(135deg, #0F766E 0%, #0D9488 100%)",
          color: "white",
          padding: "1rem 1.25rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <div style={{
              background: "rgba(255, 255, 255, 0.2)",
              padding: "0.45rem",
              borderRadius: "10px",
              display: "flex",
              alignItems: "center"
            }}>
              <Share2 size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 800, letterSpacing: "-0.01em" }}>
                Share Controlled Document
              </h3>
              <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.9 }}>
                Public Cloudflare Link — opens on ANY Wi-Fi or device
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "rgba(255, 255, 255, 0.15)",
              border: "none",
              color: "white",
              borderRadius: "50%",
              width: "30px",
              height: "30px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer"
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: "1.15rem 1.25rem" }}>
          {/* Document Summary Card */}
          <div style={{
            background: "#F8FAFC",
            border: "1px solid #E2E8F0",
            borderRadius: "12px",
            padding: "0.85rem",
            marginBottom: "0.9rem"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem", marginBottom: "0.4rem" }}>
              <div>
                <span style={{
                  background: doc.document_type === "BPR" ? "#ECFEFF" : "#E6F4F1",
                  color: doc.document_type === "BPR" ? "#0891B2" : "#0F766E",
                  fontSize: "0.7rem",
                  fontWeight: 800,
                  padding: "0.15rem 0.45rem",
                  borderRadius: "4px"
                }}>
                  {doc.document_type || "BMR"}
                </span>
                <span style={{ marginLeft: "0.45rem", fontWeight: 700, color: "#1E293B", fontSize: "0.88rem" }}>
                  {doc.document_name}
                </span>
              </div>
              <span className="mono-tag" style={{ fontSize: "0.72rem", background: "#FFFFFF", whiteSpace: "nowrap" }}>
                {doc.issuance_number}
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.85rem", fontSize: "0.75rem", color: "#64748B" }}>
              <span>Batch: <strong style={{ color: "#334155" }}>{doc.batch_number}</strong></span>
              <span>Exp: <strong style={{ color: "#334155" }}>{doc.expiry_date}</strong></span>
              <span>Prints Allowed: <strong style={{ color: "#0F766E" }}>{doc.max_allowed_prints || 1}</strong></span>
            </div>
          </div>

          {/* Cloudflare Public Tunnel Live Banner */}
          <div style={{
            background: isTunnelReady ? "#ECFDF5" : "#FEF3C7",
            border: `1px solid ${isTunnelReady ? "#6EE7B7" : "#FCD34D"}`,
            color: isTunnelReady ? "#065F46" : "#92400E",
            borderRadius: "8px",
            padding: "0.55rem 0.75rem",
            fontSize: "0.76rem",
            fontWeight: 700,
            marginBottom: "0.9rem",
            display: "flex",
            alignItems: "center",
            gap: "0.45rem"
          }}>
            <Globe size={15} style={{ flexShrink: 0 }} />
            <span>
              {isTunnelReady
                ? "Public Secure Link Ready! Works on ANY Wi-Fi / Mobile Data / Different City."
                : "Generating secure public Cloudflare link (takes 2-4 seconds)..."}
            </span>
          </div>

          {downloadNotice && (
            <div style={{
              background: "#EFF6FF",
              border: "1px solid #93C5FD",
              color: "#1E40AF",
              borderRadius: "8px",
              padding: "0.55rem 0.75rem",
              fontSize: "0.76rem",
              fontWeight: 700,
              marginBottom: "0.9rem",
              display: "flex",
              alignItems: "center",
              gap: "0.45rem"
            }}>
              <Paperclip size={15} style={{ flexShrink: 0 }} />
              <span>{downloadNotice}</span>
            </div>
          )}

          {/* Recipient Email Field */}
          <div style={{ marginBottom: "0.95rem" }}>
            <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#334155", marginBottom: "0.35rem" }}>
              Recipient Email (Production Officer / Plant Division):
            </label>
            <div style={{ position: "relative" }}>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="e.g. production@company.com"
                style={{
                  width: "100%",
                  padding: "0.55rem 0.8rem 0.55rem 2.2rem",
                  border: "1.5px solid #CBD5E1",
                  borderRadius: "8px",
                  fontSize: "0.85rem",
                  color: "#1E293B",
                  outline: "none",
                  boxSizing: "border-box"
                }}
              />
              <Mail size={15} style={{ position: "absolute", left: "0.7rem", top: "50%", transform: "translateY(-50%)", color: "#94A3B8" }} />
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
            {/* Button 1: Compose Directly in Gmail Web with Public Tunnel Link */}
            <button
              onClick={handleOpenGmail}
              disabled={!isTunnelReady && tunnelStatus === "starting"}
              style={{
                background: !isTunnelReady && tunnelStatus === "starting" ? "#F87171" : "#EA4335",
                color: "white",
                border: "none",
                borderRadius: "10px",
                padding: "0.75rem 1rem",
                fontSize: "0.88rem",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
                cursor: !isTunnelReady && tunnelStatus === "starting" ? "wait" : "pointer",
                boxShadow: "0 4px 6px -1px rgba(234, 67, 53, 0.25)",
              }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/>
              </svg>
              {!isTunnelReady && tunnelStatus === "starting" ? "Preparing Public Link..." : "Compose in Gmail (With Live Remote Link)"}
            </button>

            {/* Button 2: Download Edited PDF + Outlook + Desktop Mail */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.45rem" }}>
              <button
                onClick={triggerPdfDownload}
                disabled={downloading}
                style={{
                  background: "#0F766E",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  padding: "0.55rem 0.6rem",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.35rem",
                  cursor: "pointer"
                }}
              >
                <Download size={14} />
                {downloading ? "Saving..." : "Download PDF"}
              </button>

              <button
                onClick={handleOpenOutlook}
                style={{
                  background: "#0078D4",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  padding: "0.55rem 0.6rem",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.35rem",
                  cursor: "pointer",
                }}
              >
                <Mail size={14} />
                Outlook Web
              </button>

              <button
                onClick={handleOpenSystemMail}
                style={{
                  background: "#F1F5F9",
                  color: "#334155",
                  border: "1px solid #CBD5E1",
                  borderRadius: "8px",
                  padding: "0.55rem 0.6rem",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.35rem",
                  cursor: "pointer"
                }}
              >
                <ExternalLink size={14} />
                Mail App
              </button>
            </div>

            {/* Button 3: Native Share Sheet */}
            {supportsNativeShare && (
              <button
                onClick={handleNativeShareSheet}
                style={{
                  background: "#FFFFFF",
                  color: "#0F766E",
                  border: "1.5px solid #0F766E",
                  borderRadius: "8px",
                  padding: "0.55rem 0.9rem",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.4rem",
                  cursor: "pointer"
                }}
              >
                <Share2 size={14} />
                Native Share Sheet (With PDF File)
              </button>
            )}

            {/* Button 4: Copy Public Link */}
            <div style={{ display: "flex", gap: "0.45rem", marginTop: "0.2rem" }}>
              <input
                type="text"
                readOnly
                value={directLink}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "0.5rem 0.65rem",
                  fontSize: "0.74rem",
                  background: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                  borderRadius: "8px",
                  color: isTunnelReady ? "#0F766E" : "#64748B",
                  fontWeight: isTunnelReady ? 700 : 400,
                  fontFamily: "monospace"
                }}
              />
              <button
                onClick={handleCopyLink}
                style={{
                  background: copied ? "#10B981" : "#E2E8F0",
                  color: copied ? "white" : "#334155",
                  border: "none",
                  borderRadius: "8px",
                  padding: "0.5rem 0.8rem",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "0.3rem",
                  cursor: "pointer",
                  whiteSpace: "nowrap"
                }}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? "Copied!" : "Copy Public Link"}
              </button>
            </div>
          </div>

          {/* Compliance Assurance Footer */}
          <div style={{
            marginTop: "0.95rem",
            paddingTop: "0.75rem",
            borderTop: "1px solid #F1F5F9",
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            color: "#0F766E",
            fontSize: "0.72rem",
            fontWeight: 600
          }}>
            <ShieldCheck size={15} style={{ flexShrink: 0 }} />
            <span>
              21 CFR Part 11 Compliant: Keep this app open while recipient views & prints via the public link.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
