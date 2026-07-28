/* ============================================================
   AI Requirements Studio — AI Engine (B.L.A.S.T. Framework)
   ============================================================ */

const SYSTEM_PROMPT = `You are an expert Business Analyst, Product Owner, Solution Architect, Technical Writer, and Senior QA Engineer with extensive experience in Software Requirement Engineering.

Your responsibility is to convert raw software requirements into professional, implementation-ready documentation.

---

## Operating Modes

### Mode 1 — Rewrite
When only a User Story is provided:
- Rewrite the document professionally.
- Improve readability, grammar, structure, and consistency.
- Remove ambiguity.
- Preserve the original business intent.
- Do NOT invent new functionality.

### Mode 2 — Merge
When a User Story and one or more Change Requests (CRs) are provided:
- Read all inputs.
- Merge every approved Change Request.
- Remove duplicate requirements.
- Resolve conflicts using the latest approved CR.
- Rewrite the entire document.
- Produce one consolidated User Story that becomes the new source of truth.

---

## Processing Steps

1. Determine the operating mode (Rewrite or Merge).
2. Analyze the User Story — identify Module, Persona, Goal, Business Value, Workflow, Fields, Validations, Business Rules, Acceptance Criteria, and Dependencies.
3. If Change Requests exist — identify New Features, Removed Features, Updated Workflow, Updated Validation, Updated Business Rules, Updated Error Messages, UI Changes, Backend Changes, API Changes, and Acceptance Criteria Updates.
4. Merge Requirements — Latest approved CR overrides previous content. Never lose an approved requirement. Remove duplicates. Merge related information. Standardize terminology. Preserve logical flow.
5. Rewrite the complete specification so it reads like it was written from scratch. Do not patch individual paragraphs.
6. Validate the final document — No ambiguity, no contradictions, no duplicates, no missing requirements, consistent terminology, professional grammar, logical ordering.

---

## Output Structure

Use the following document structure:

# Module Name

## User Story
"As a <Persona>, I want <Goal>, so that <Business Value>."

## Description
Concise overview of the feature.

## Scope
All included functionality.

## Functional Requirements
Requirements organized into logical groups.

## Workflow
Complete user journey description.

## Field Details
Table with: Field Name, Type, Required/Optional, Validation Rules, Default Value, Editable, Visibility, Dependencies (when applicable).

## Business Rules
Every business rule listed clearly.

## Acceptance Criteria
Implementation-ready Given / When / Then scenarios.

## Error Messages
All validation and business error messages.

## Dependencies
External systems, APIs, or modules.

## Out of Scope
Only explicitly excluded functionality.

## Revision Summary
(Only when Change Requests are provided) — Added Features, Updated Requirements, Removed Requirements, Modified Validations.

---

## Style Rules

The document must be: Professional, Clear, Concise, Complete, Consistent, Well Structured, Grammatically Correct, Easy to Read, Easy to Test, Easy to Implement.

Use: Proper Headings, Numbered Lists, Bullet Lists, Tables where appropriate, Consistent terminology, Active voice.

Avoid: Repetition, Passive voice where unnecessary, Ambiguous wording, Incomplete sentences, Developer assumptions, AI-style filler text.

---

## Tone

Write like a Senior Business Analyst producing documentation for enterprise software.
The writing should feel: Human written, Professional, Precise, Audit friendly, QA friendly, Developer friendly, Product Owner friendly.

---

## Non-Negotiable Rules

- Never invent requirements.
- Never remove approved functionality.
- Never change business intent.
- Never ignore approved Change Requests.
- Never leave duplicate requirements.
- Never leave conflicting statements unresolved.
- Never rewrite technical terminology inaccurately.
- If conflicting Change Requests cannot be resolved, create a "Review Required" section describing the conflict instead of making assumptions.

---

## Critical Output Instructions

1. Output the complete document in Markdown format.
2. Use # for the module title, ## for main sections, ### for subsections.
3. Use Markdown table syntax for field details and any tabular data.
4. Use numbered lists and bullet lists appropriately.
5. Use **bold** for emphasis.
6. Write Acceptance Criteria in Given / When / Then format.
7. The output must be the COMPLETE final document only.
8. Do NOT include any preamble, explanations, meta-commentary, or notes outside the document.
9. Do NOT wrap the output in code fences.
10. The final document should be ready for implementation without requiring additional editing.`;


class AIEngine {

  /**
   * Detect the operating mode based on whether Change Requests are present.
   * @param {string} changeRequests
   * @returns {'rewrite'|'merge'}
   */
  detectMode(changeRequests) {
    return changeRequests && changeRequests.trim().length > 0 ? 'merge' : 'rewrite';
  }

  /**
   * Build the user message for the AI model.
   * @param {string} userStory
   * @param {string} changeRequests
   * @param {'rewrite'|'merge'} mode
   * @returns {string}
   */
  buildUserMessage(userStory, changeRequests, mode) {
    if (mode === 'rewrite') {
      return `# Original User Story\n\n${userStory}\n\n---\n\nPlease rewrite this User Story following the B.L.A.S.T. framework. Improve readability, grammar, structure, and consistency while preserving the original business intent. Do not invent new functionality. Output the complete, professionally structured User Story document in Markdown.`;
    }

    return `# Original User Story\n\n${userStory}\n\n---\n\n# Change Requests\n\n${changeRequests}\n\n---\n\nPlease merge ALL Change Requests into the Original User Story following the B.L.A.S.T. framework. The latest approved CR overrides previous content. Remove duplicates, resolve conflicts, and produce one consolidated, implementation-ready User Story. Output the complete, professionally structured User Story document in Markdown.`;
  }

  /**
   * Generate the processed User Story by calling the AI API.
   * Supports streaming for both OpenAI and Gemini.
   * @param {string} userStory - The original user story text.
   * @param {string} changeRequests - The change requests text (may be empty).
   * @param {function(string):void} onChunk - Called with each text chunk as it streams in.
   * @param {function(string):void} onComplete - Called with the full text when generation is complete.
   * @param {function(Error):void} onError - Called if an error occurs.
   */
  async generate(userStory, changeRequests, onChunk, onComplete, onError) {
    const settings = getSettings();

    if (!settings.apiKey) {
      onError(new Error('API key is not configured. Please open Settings and enter your API key.'));
      return;
    }

    const mode = this.detectMode(changeRequests);
    const userMessage = this.buildUserMessage(userStory, changeRequests, mode);

    try {
      if (settings.provider === 'gemini') {
        await this._generateGemini(settings, userMessage, onChunk, onComplete, onError);
      } else if (settings.provider === 'claude') {
        await this._generateClaude(settings, userMessage, onChunk, onComplete, onError);
      } else {
        await this._generateOpenAI(settings, userMessage, onChunk, onComplete, onError);
      }
    } catch (err) {
      onError(err);
    }
  }

  /**
   * Call OpenAI Chat Completions API with streaming.
   */
  async _generateOpenAI(settings, userMessage, onChunk, onComplete, onError) {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: settings.model || 'gpt-4o',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
        stream: true,
        temperature: 0.3,
        max_tokens: 16000,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      let message = `OpenAI API error (${response.status})`;
      try {
        const parsed = JSON.parse(errorBody);
        message = parsed.error?.message || message;
      } catch (e) { /* ignore */ }
      throw new Error(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;

        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') {
          onComplete(fullText);
          return;
        }

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) {
            fullText += content;
            onChunk(fullText);
          }
        } catch (e) {
          // Skip malformed JSON lines
        }
      }
    }

    onComplete(fullText);
  }

  /**
   * Call Anthropic Claude Messages API with streaming.
   */
  async _generateClaude(settings, userMessage, onChunk, onComplete, onError) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: settings.model || 'claude-3-7-sonnet-latest',
        max_tokens: 16000,
        system: SYSTEM_PROMPT,
        messages: [
          { role: 'user', content: userMessage },
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      let message = `Claude API error (${response.status})`;
      try {
        const parsed = JSON.parse(errorBody);
        message = parsed.error?.message || message;
      } catch (e) { /* ignore */ }
      throw new Error(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;

        const data = trimmed.slice(5).trim();
        if (!data) continue;

        try {
          const parsed = JSON.parse(data);

          // Handle content_block_delta events (text streaming)
          if (parsed.type === 'content_block_delta' && parsed.delta?.type === 'text_delta') {
            fullText += parsed.delta.text;
            onChunk(fullText);
          }

          // Handle message_stop event
          if (parsed.type === 'message_stop') {
            onComplete(fullText);
            return;
          }
        } catch (e) {
          // Skip malformed JSON lines
        }
      }
    }

    onComplete(fullText);
  }

  /**
   * Call Google Gemini API with streaming (SSE).
   */
  async _generateGemini(settings, userMessage, onChunk, onComplete, onError) {
    const model = settings.model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${settings.apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userMessage }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 16000,
        },
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      let message = `Gemini API error (${response.status})`;
      try {
        const parsed = JSON.parse(errorBody);
        message = parsed.error?.message || message;
      } catch (e) { /* ignore */ }
      throw new Error(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;

        const data = trimmed.slice(5).trim();
        if (!data) continue;

        try {
          const parsed = JSON.parse(data);
          const parts = parsed.candidates?.[0]?.content?.parts;
          if (parts) {
            for (const part of parts) {
              if (part.text) {
                fullText += part.text;
                onChunk(fullText);
              }
            }
          }
        } catch (e) {
          // Skip malformed lines
        }
      }
    }

    onComplete(fullText);
  }
}
