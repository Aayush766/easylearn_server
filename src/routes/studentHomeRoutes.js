import { Router } from "express";
import { authenticate, authorize } from "../middleware/authenticate.js";
import { getStudentHome, getStudentHomeForAdmin, updateStudentHome } from "../controllers/studentHomeController.js";

const router = Router();
router.get("/", authenticate, authorize("LEARNER"), getStudentHome);
router.get("/manage", authenticate, authorize("SUPER_ADMIN"), getStudentHomeForAdmin);
router.put("/", authenticate, authorize("SUPER_ADMIN"), updateStudentHome);
export default router;
