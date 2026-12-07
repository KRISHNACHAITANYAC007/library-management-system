import { Router } from "express";
import { listFines, settleFine, getReceipt } from "../controllers/finePayment.controller.js";
import { listMembers, counterIssue, counterReturn } from "../controllers/counter.controller.js";

import {
    issueBook,
    returnBook,
    getAllIssuedRecords,
    getMyRecords,
    getAllOverdueBooks,
    getMyIssuedRecords,
    getAllDueSoonBooks,
    getMyDueSoonBooks,
    getMyOverdueBooks,
    getAllRecords 
} from "../controllers/borrowRecord.controller.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyStaff } from "../middlewares/staff.middleware.js";
import { verifyLibrarian } from "../middlewares/librarian.middleware.js";

const router = Router();
router.get("/fines",verifyJWT,verifyLibrarian,listFines);
router.post("/fines/:recordId/settle",verifyJWT,verifyLibrarian,settleFine);
router.get("/fines/:recordId/receipt",verifyJWT,getReceipt);
router.get('/counter/members',verifyJWT,verifyLibrarian,listMembers);
router.post('/counter/issue',verifyJWT,verifyLibrarian,counterIssue);
router.patch('/counter/return/:recordId',verifyJWT,verifyLibrarian,counterReturn);

// Issue Book
router.route("/issue").post(
    verifyJWT,
    verifyLibrarian,
    issueBook
);


router.route("/return/:recordId").patch(
    verifyJWT,
    verifyLibrarian,
    returnBook
);


router.route("/my-records").get(
    verifyJWT,
    getMyRecords
);


router.route("/my-issued").get(
    verifyJWT,
    getMyIssuedRecords
);


router.route("/my-overdue").get(
    verifyJWT,
    getMyOverdueBooks
);


router.route("/my-due-soon").get(
    verifyJWT,
    getMyDueSoonBooks
);


router.route("/issued-records").get(
    verifyJWT,
    verifyLibrarian,
    getAllIssuedRecords
);

router.route("/all-records").get(
    verifyJWT,
    verifyStaff,
    getAllRecords 
);


router.route("/overdue").get(
    verifyJWT,
    verifyLibrarian,
    getAllOverdueBooks
);


router.route("/due-soon").get(
    verifyJWT,
    verifyLibrarian,
    getAllDueSoonBooks
);

export default router;