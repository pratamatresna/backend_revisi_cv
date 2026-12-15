import "express";

declare global {
  namespace Express {
    interface Request {
      ownerKey: string;
      requestId: string;
    }
  }
}

export {};
