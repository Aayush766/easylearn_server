import StudentHomeContent from "../models/StudentHomeContent.js";
import AuditLog from "../models/AuditLog.js";
import AppError from "../utils/AppError.js";
import { ok } from "../utils/api.js";

const defaults = {
  heroTitle: "Keep pushing boundaries. Code. Design. Conquer.",
  heroEyebrow: "Pro Learner Mode",
  heroQuote: "Discipline today creates opportunities tomorrow.",
  heroImage: "https://res.cloudinary.com/vtdgatjd/image/upload/v1798142223/prime-easy-learn/static-assets/prime-easy-learn/static-assets/public/assets/student/hero-student.png",
  bannerTitle: "Small daily wins build massive results.",
  bannerText: "Keep grinding, your future self will thank you.",
  bannerImage: "https://res.cloudinary.com/vtdgatjd/image/upload/v1798142219/prime-easy-learn/static-assets/prime-easy-learn/static-assets/public/assets/student/bottom-banner.png",
  footerText: "© 2026 Prime Easy Learn Training Institute. All rights reserved.",
  footerLinks: [{ label: "Privacy", url: "/privacy" }, { label: "Terms", url: "/terms" }, { label: "Help", url: "/student/support" }],
  sections: ["hero", "stats", "courses", "progress", "achievement", "quickLinks", "banner", "streak"],
};
const safeLink = (url) => typeof url === "string" && (url.startsWith("/") && !url.startsWith("//") || /^https:\/\//i.test(url));

export async function getStudentHome(req, res, next) {
  try {
    const doc = await StudentHomeContent.findOne({ key: "main" }).lean();
    ok(res, "Student home content fetched successfully.", { content: { ...defaults, ...(doc?.content || {}) } });
  } catch (error) { next(error); }
}

export async function getStudentHomeForAdmin(req, res, next) {
  try {
    const doc = await StudentHomeContent.findOne({ key: "main" }).lean();
    const published = { ...defaults, ...(doc?.content || {}) };
    ok(res, "Student home editor content fetched successfully.", {
      content: published,
      draftContent: { ...published, ...(doc?.draftContent || {}) },
      status: doc?.status || "PUBLISHED",
    });
  } catch (error) { next(error); }
}

export async function updateStudentHome(req, res, next) {
  try {
    const { content, action = "publish" } = req.body || {};
    if (!content || typeof content !== "object" || Array.isArray(content)) throw new AppError("Student home content must be an object.", { code: "VALIDATION_ERROR", statusCode: 400 });
    if (!Array.isArray(content.sections) || content.sections.some((section) => !["hero", "stats", "courses", "progress", "achievement", "quickLinks", "banner", "streak"].includes(section))) throw new AppError("Student home sections contain an unsupported section.", { code: "VALIDATION_ERROR", statusCode: 400 });
    if (!Array.isArray(content.footerLinks) || content.footerLinks.length > 20) throw new AppError("Student home footer links are invalid.", { code: "VALIDATION_ERROR", statusCode: 400 });
    if (content.footerLinks.some((link) => !link || typeof link.label !== "string" || !safeLink(link.url))) throw new AppError("Footer links must have a label and a secure URL.", { code: "VALIDATION_ERROR", statusCode: 400 });
    if (!new Set(["publish", "save-draft"]).has(action)) throw new AppError("Choose whether to save a draft or publish the student home.", { code: "VALIDATION_ERROR", statusCode: 400 });
    const update = action === "publish" ? { content, draftContent: content, status: "PUBLISHED" } : { draftContent: content, status: "DRAFT" };
    const doc = await StudentHomeContent.findOneAndUpdate({ key: "main" }, { $set: update }, { upsert: true, new: true, runValidators: true });
    await AuditLog.create({ actorId: req.user._id, action: action === "publish" ? "STUDENT_HOME_PUBLISHED" : "STUDENT_HOME_DRAFT_SAVED", entityType: "StudentHomeContent", entityId: doc._id });
    ok(res, action === "publish" ? "Student home published successfully." : "Student home draft saved successfully.", { content: doc.content, draftContent: doc.draftContent, status: doc.status });
  } catch (error) { next(error); }
}
