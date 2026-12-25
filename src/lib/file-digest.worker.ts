import { digestPieces } from "./digest-pieces"

self.onmessage = ({ data }: MessageEvent<File>) =>
  void digestPieces(data, (message) => self.postMessage(message))
