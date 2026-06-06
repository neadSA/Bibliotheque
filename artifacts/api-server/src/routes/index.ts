import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import booksRouter from "./books";
import moviesRouter from "./movies";
import searchRouter from "./search";
import libraryRouter from "./library";
import reviewsRouter from "./reviews";
import progressRouter from "./progress";
import profileRouter from "./profile";
import feedRouter from "./feed";
import chatRouter from "./chat";
import trendingRouter from "./trending";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(booksRouter);
router.use(moviesRouter);
router.use(searchRouter);
router.use(libraryRouter);
router.use(reviewsRouter);
router.use(progressRouter);
router.use(profileRouter);
router.use(feedRouter);
router.use(chatRouter);
router.use(trendingRouter);

export default router;
