import LandingContent from "../models/LandingContent.js";
import AuditLog from "../models/AuditLog.js";
import AppError from "../utils/AppError.js";
import { ok } from "../utils/api.js";
const safeUrl = (value, link = false) => typeof value === "string" && (value.startsWith("/") && !value.startsWith("//") || value.startsWith("#") || /^https:\/\//i.test(value) || link && /^(mailto|tel):/i.test(value));
function validateLandingContent(content) {
  for (const field of ["sections", "courses", "videos", "testimonials", "headerNav", "headerButtons", "footerLinks", "footerNav", "footerCourses", "footerLegalLinks", "socialLinks", "stats", "heroBenefits", "heroVisualFeatures", "whyItems"]) if (content[field] !== undefined && !Array.isArray(content[field])) return `${field} must be a list.`;
  const visit = (value) => {
    if (!value || typeof value !== "object") return "";
    for (const [key, child] of Object.entries(value)) {
      if (Array.isArray(child)) { for (const item of child) { const issue = visit(item); if (issue) return issue; } continue; }
      if (child && typeof child === "object") { const issue = visit(child); if (issue) return issue; continue; }
      if (["image", "video", "videoPoster", "mediaUrl", "thumbnail", "logo"].includes(key) && child && !safeUrl(child)) return "Media links must use HTTPS or a same-site path.";
      if ((key.toLowerCase().endsWith("url") || key.toLowerCase().endsWith("href")) && child && !safeUrl(child, true)) return "Page links must use HTTPS or a same-site path.";
    }
    return "";
  };
  return visit(content);
}
export async function getLanding(req, res, next) { try { const doc = await LandingContent.findOne({ key: "main" }).lean(); ok(res, "Landing page content fetched successfully.", { content: doc?.content || {} }); } catch (error) { next(error); } }
export async function getLandingForAdmin(req, res, next) { try { const doc = await LandingContent.findOne({ key: "main" }).lean(); const status = doc?.status || "PUBLISHED"; const hasDraft = doc?.draftContent && Object.keys(doc.draftContent).length > 0; const draftContent = status === "DRAFT" && hasDraft ? doc.draftContent : (doc?.content || {}); ok(res, "Landing page editor content fetched successfully.", { content: doc?.content || {}, draftContent, status }); } catch (error) { next(error); } }
export async function updateLanding(req, res, next) {
  try {
    const { content, action = "publish" } = req.body || {};
    if (!content || typeof content !== "object" || Array.isArray(content)) throw new AppError("Landing content must be an object.", { code: "VALIDATION_ERROR", statusCode: 400 });
    const validationError = validateLandingContent(content);
    if (validationError) throw new AppError(validationError, { code: "VALIDATION_ERROR", statusCode: 400 });
    if (!["save-draft", "publish"].includes(action)) throw new AppError("Choose whether to save a draft or publish the landing page.", { code: "VALIDATION_ERROR", statusCode: 400 });
    const update = action === "publish" ? { content, draftContent: content, status: "PUBLISHED" } : { draftContent: content, status: "DRAFT" };
    const doc = await LandingContent.findOneAndUpdate({ key: "main" }, { $set: update }, { upsert: true, new: true, runValidators: true });
    await AuditLog.create({ actorId: req.user._id, action: action === "publish" ? "LANDING_PAGE_PUBLISHED" : "LANDING_PAGE_DRAFT_SAVED", entityType: "LandingContent", entityId: doc._id });
    ok(res, action === "publish" ? "Landing page published successfully." : "Landing page draft saved successfully.", { content: doc.content, draftContent: doc.draftContent, status: doc.status });
  } catch (error) { next(error); }
}
