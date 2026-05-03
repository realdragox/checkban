import { Router, type IRouter } from "express";
import healthRouter from "./health";
import banRouter from "./ban";

const router: IRouter = Router();

router.use(healthRouter);
router.use(banRouter);

export default router;
