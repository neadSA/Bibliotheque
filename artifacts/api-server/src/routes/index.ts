import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import booksRouter from "./books";
import moviesRouter from "./movies";
import searchRouter from "./search";
import libraryRouter from "./library";
import reviewsRouter from "./reviews";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(booksRouter);
router.use(moviesRouter);
router.use(searchRouter);
router.use(libraryRouter);
router.use(reviewsRouter);

export default router;
