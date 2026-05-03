import { Router, type IRouter } from "express";
import healthRouter from "./health";
import banRouter from "./ban";
import waStatusRouter from "./wa-status";

const router: IRouter = Router();

router.use(healthRouter);
router.use(banRouter);
router.use(waStatusRouter);

export default router;
