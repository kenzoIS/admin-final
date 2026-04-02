import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import styles from "./donor-review.module.css";
import { apiFetch } from "@/lib/api";

interface DonorDetail {
  id: string;
  name: string;
  amount: number;
  currency: string;
  status: string;
  submittedDate: string;
  location: string;
  phone: string;
  address: string;
  campaignTitle: string;
  paymentMethod: string;
  transactionRef: string;
  message: string;
  isAnonymous: boolean;
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: currency || "PHP",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

function getStatusLabel(status: string) {
  if (status === "confirmed" || status === "completed") return "Accepted";
  if (status === "failed" || status === "refunded") return "Rejected";
  return "Pending Review";
}

export default function DonorReviewPage() {
  const router = useRouter();
  const { id } = router.query;
  const [donor, setDonor] = useState<DonorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<"approve" | "reject" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    async function fetchDonor() {
      setLoading(true);
      try {
        const data = await apiFetch<any>(`/donors/${id}`);
        const profile = data.user_profiles;
        const submittedAt = data.donated_at ? new Date(data.donated_at) : null;
        const fullName = profile ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() : "";

        setDonor({
          id: data.id,
          name: data.anonymous ? "Anonymous Donor" : fullName || "Unknown Donor",
          amount: Number(data.amount ?? 0),
          currency: data.currency ?? "PHP",
          status: data.status ?? "pending",
          submittedDate: submittedAt
            ? submittedAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
            : "Date unavailable",
          location: profile
            ? `${profile.municipality ?? ""}, ${profile.province ?? ""}`.replace(/^, |, $/g, "")
            : "",
          phone: profile?.phone ?? "",
          address: profile
            ? [profile.address, profile.barangay, profile.municipality, profile.province].filter(Boolean).join(", ")
            : "",
          campaignTitle: data.bh_campaigns?.title ?? "General Donation",
          paymentMethod: data.payment_method ?? "Not specified",
          transactionRef: data.transaction_ref ?? "Not provided",
          message: data.message ?? "No donor message was included with this contribution.",
          isAnonymous: Boolean(data.anonymous),
        });
      } catch (err) {
        console.error("Error fetching donor:", err);
        setDonor(null);
      } finally {
        setLoading(false);
      }
    }

    fetchDonor();
  }, [id]);

  const updateStatus = async (nextStatus: "confirmed" | "failed") => {
    if (!donor || actionLoading) return;

    const nextAction = nextStatus === "confirmed" ? "approve" : "reject";
    setActionLoading(nextAction);
    setActionError(null);

    try {
      await apiFetch(`/donors/${donor.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });

      setDonor((prev) => (prev ? { ...prev, status: nextStatus } : prev));
      router.push("/donors");
    } catch (err: any) {
      setActionError(err?.message ?? "Failed to update donor application");
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className={styles.notFound}>
        <Header />
        <main className={styles.notFoundContent}>
          <p className={styles.notFoundText}>Loading donor application...</p>
        </main>
        <Footer />
      </div>
    );
  }

  if (!donor) {
    return (
      <div className={styles.notFound}>
        <Header />
        <main className={styles.notFoundContent}>
          <div>
            <p className={styles.notFoundText}>Donor application not found</p>
            <button onClick={() => router.push("/donors")} className={styles.notFoundButton}>
              Back to Donors
            </button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const statusLabel = getStatusLabel(donor.status);
  const statusClass =
    statusLabel === "Accepted"
      ? styles.statusAccepted
      : statusLabel === "Rejected"
        ? styles.statusRejected
        : styles.statusUnderReview;

  return (
    <div className={styles.container}>
      <Header />

      <main className={styles.main}>
        <div className={styles.breadcrumb}>
          <Link href="/" className={styles.breadcrumbLink}>Dashboard</Link>
          <span>/</span>
          <Link href="/donors" className={styles.breadcrumbLink}>Donor Applications</Link>
          <span>/</span>
          <span className={styles.breadcrumbActive}>{donor.name}</span>
        </div>

        <div className={styles.applicantHeader}>
          <div className={styles.headerContent}>
            <div className={styles.applicantInfo}>
              <div className={styles.applicantAvatar}>
                <svg className={styles.avatarIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 1v22" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </div>
              <div>
                <h1 className={styles.applicantName}>{donor.name}</h1>
                <p className={styles.applicantTitle}>{donor.campaignTitle}</p>
                <p className={styles.applicantDate}>Submitted on {donor.submittedDate}</p>
              </div>
            </div>

            <div className={styles.headerActions}>
              <span className={`${styles.statusBadge} ${statusClass}`}>{statusLabel}</span>
              {actionError && <span className={styles.errorText}>{actionError}</span>}
              <button
                onClick={() => updateStatus("confirmed")}
                className={styles.approveButton}
                disabled={Boolean(actionLoading)}
              >
                {actionLoading === "approve" ? "Processing..." : "Accept"}
              </button>
              <button
                onClick={() => updateStatus("failed")}
                className={styles.rejectButton}
                disabled={Boolean(actionLoading)}
              >
                {actionLoading === "reject" ? "Processing..." : "Reject"}
              </button>
            </div>
          </div>
        </div>

        <div className={styles.gridLayout}>
          <div className={styles.mainColumn}>
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Donor Information</h2>
              <div className={styles.infoGrid}>
                <div className={styles.infoItem}>
                  <label className={styles.infoLabel}>Amount</label>
                  <p className={styles.infoValue}>{formatCurrency(donor.amount, donor.currency)}</p>
                </div>
                <div className={styles.infoItem}>
                  <label className={styles.infoLabel}>Payment Method</label>
                  <p className={styles.infoValue}>{donor.paymentMethod}</p>
                </div>
                <div className={styles.infoItem}>
                  <label className={styles.infoLabel}>Phone</label>
                  <p className={styles.infoValue}>{donor.phone || "No contact number"}</p>
                </div>
                <div className={styles.infoItem}>
                  <label className={styles.infoLabel}>Location</label>
                  <p className={styles.infoValue}>{donor.location || "Location unavailable"}</p>
                </div>
                <div className={styles.infoItem}>
                  <label className={styles.infoLabel}>Address</label>
                  <p className={styles.infoValue}>{donor.address || "Address unavailable"}</p>
                </div>
                <div className={styles.infoItem}>
                  <label className={styles.infoLabel}>Anonymous</label>
                  <p className={styles.infoValue}>{donor.isAnonymous ? "Yes" : "No"}</p>
                </div>
              </div>
            </div>

            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Donation Summary</h2>
              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Campaign</h3>
                <p className={styles.sectionDescription}>{donor.campaignTitle}</p>
              </div>
              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Transaction Reference</h3>
                <p className={styles.sectionDescription}>{donor.transactionRef}</p>
              </div>
              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Donor Message</h3>
                <p className={styles.sectionDescription}>{donor.message}</p>
              </div>
            </div>
          </div>

          <div className={styles.sidebar}>
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Review Timeline</h2>
              <div className={styles.timeline}>
                <div className={styles.timelineItem}>
                  <div className={styles.timelineMarker}>
                    <div className={styles.timelineDot} />
                    <div className={styles.timelineLine} />
                  </div>
                  <div className={styles.timelineContent}>
                    <p className={styles.timelineEvent}>Donation submitted</p>
                    <p className={styles.timelineDate}>{donor.submittedDate}</p>
                  </div>
                </div>
                <div className={styles.timelineItem}>
                  <div className={styles.timelineMarker}>
                    <div className={`${styles.timelineDot} ${statusLabel === "Pending Review" ? styles.timelineDotPending : ""}`} />
                  </div>
                  <div className={styles.timelineContent}>
                    <p className={`${styles.timelineEvent} ${statusLabel === "Pending Review" ? styles.timelineEventPending : ""}`}>
                      {statusLabel}
                    </p>
                    <p className={styles.timelineDate}>
                      {statusLabel === "Pending Review" ? "Awaiting decision" : "Updated in donor queue"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Review Guidance</h2>
              <div className={styles.notesSection}>
                <p className={styles.sectionDescription}>
                  Confirm the transaction reference, donation amount, and campaign target before accepting.
                </p>
                <p className={styles.sectionDescription}>
                  Reject entries that cannot be verified, have invalid payment details, or should not be posted to the donation history.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
