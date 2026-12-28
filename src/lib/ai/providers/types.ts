export interface GeneratedImage {
  bytes: Uint8Array;
  contentType: string;
}

export interface ImageRequest {
  prompt: string;
}

export interface ImageProvider {
  id: string;
  isConfigured(): boolean;
  generate(request: ImageRequest): Promise<GeneratedImage>;
}
