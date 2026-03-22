'use server';
/**
 * @fileOverview Certificate straightening AI flow.
 *
 * - straightenCertificate - A function that takes a photo of a certificate and returns a digitized, straightened version.
 * - StraightenCertificateInput - The input type for the straightenCertificate function.
 * - StraightenCertificateOutput - The return type for the straightenCertificate function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const StraightenCertificateInputSchema = z.object({
  imageDataUri: z.string().describe("A photo of a certificate, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."),
});
export type StraightenCertificateInput = z.infer<typeof StraightenCertificateInputSchema>;

const StraightenCertificateOutputSchema = z.object({
  straightenedImageUrl: z.string().describe('The data URI of the straightened and digitized certificate image.').optional(),
  error: z.string().optional(),
});
export type StraightenCertificateOutput = z.infer<typeof StraightenCertificateOutputSchema>;

export async function straightenCertificate(input: StraightenCertificateInput): Promise<StraightenCertificateOutput> {
  return straightenCertificateFlow(input);
}

const straightenCertificateFlow = ai.defineFlow(
  {
    name: 'straightenCertificateFlow',
    inputSchema: StraightenCertificateInputSchema,
    outputSchema: StraightenCertificateOutputSchema,
  },
  async (input): Promise<StraightenCertificateOutput> => {
    try {
      const response = await ai.generate({
        model: 'googleai/gemini-2.5-flash-image',
        prompt: [
          { media: { url: input.imageDataUri } },
          { text: 'You are a professional document scanner. Identify the certificate or document in this photo. Generate a perfectly straightened, top-down, cropped digital version of it. Remove all background elements like desks, hands, or shadows. Correct the perspective so the document is perfectly rectangular and fills the frame. Ensure the text is clear, sharp, and perfectly aligned as if it were scanned by a high-end flatbed scanner.' },
        ],
        config: {
          responseModalities: ['TEXT', 'IMAGE'],
        },
      });

      // Check for media in top-level or in message content parts
      const media = response.media || response.message?.content.find(part => !!part.media)?.media;

      if (!media || !media.url) {
        console.error('No media returned from AI:', response);
        return { error: 'The AI could not generate a straightened version of this image.' };
      }

      return { straightenedImageUrl: media.url };
    } catch (e: any) {
      console.error('Straighten Flow Error:', e);
      return { error: e.message || 'An unknown error occurred during image straightening.' };
    }
  }
);
