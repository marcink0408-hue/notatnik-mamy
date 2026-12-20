export { optimizeImageForOcr, type ImageOptimizationProgress } from "./imageProcessor";
export { sendToOcrSpace, extractFirstResult, OcrSpaceError, type OcrSpaceOptions } from "./ocrClient";
export { parseOcrSpaceOverlay, parseOcrSpaceFallback } from "./receiptParser";
export { verifyLineItem, verifyReceiptItems, detectTotalFromHeader, compareSums } from "./receiptMath";
export {
  getCorrectionsByNip,
  saveCorrection,
  deleteCorrection,
  getAllCorrections,
  applyStoredCorrections,
} from "./correctionDictionary";
export type {
  ReceiptItemOcr,
  ReceiptHeaderOcr,
  ReceiptOcrResult,
  StoreProfile,
  CorrectionAlias,
  OcrWord,
  OcrLine,
  OcrOverlay,
  OcrParsedResult,
  OcrSpaceResponse,
} from "./receiptTypes";
export { getOcrSpaceApiKey, isOcrConfigured, OCR_SPACE_ENDPOINT } from "./ocrConfig";