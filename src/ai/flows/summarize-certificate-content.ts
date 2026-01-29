'use server';

/**
 * @fileOverview Summarizes the text content of a certificate.
 *
 * - summarizeCertificateContent - A function that summarizes the certificate content.
 * - SummarizeCertificateContentInput - The input type for the summarizeCertificateContent function.
 * - SummarizeCertificateContentOutput - The return type for the summarizeCertificateContent function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeCertificateContentInputSchema = z.object({
  text: z
    .string()
    .describe('The extracted text content from the certificate.'),
});
export type SummarizeCertificateContentInput = z.infer<
  typeof SummarizeCertificateContentInputSchema
>;

const SummarizeCertificateContentOutputSchema = z.object({
  summary: z.string().describe('A concise summary of the certificate content.'),
});
export type SummarizeCertificateContentOutput = z.infer<
  typeof SummarizeCertificateContentOutputSchema
>;

export async function summarizeCertificateContent(
  input: SummarizeCertificateContentInput
): Promise<SummarizeCertificateContentOutput> {
  return summarizeCertificateContentFlow(input);
}

const prompt = ai.definePrompt({
  name: 'summarizeCertificateContentPrompt',
  input: {schema: SummarizeCertificateContentInputSchema},
  output: {schema: SummarizeCertificateContentOutputSchema},
  prompt: `You are an AI expert in understanding documents and certificates.

  Summarize the following text from the certificate in a concise manner:

  {{{text}}}`,
});

const summarizeCertificateContentFlow = ai.defineFlow(
  {
    name: 'summarizeCertificateContentFlow',
    inputSchema: SummarizeCertificateContentInputSchema,
    outputSchema: SummarizeCertificateContentOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
