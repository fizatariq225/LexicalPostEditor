import { useEffect, useState } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $convertToMarkdownString,
  $convertFromMarkdownString,
  TRANSFORMERS,
} from "@lexical/markdown";
import { $getRoot, $createParagraphNode, $createTextNode } from "lexical";

const MarkdownPlugin = ({ markdownMode }) => {
  const [editor] = useLexicalComposerContext();
  const [savedRichTextState, setSavedRichTextState] = useState(null);

  useEffect(() => {
    if (markdownMode) {
      // Save the current rich text state before converting
      const currentState = editor.getEditorState();
      setSavedRichTextState(currentState);

      // Convert current rich text to markdown string
      editor.update(() => {
        const root = $getRoot();
        const markdown = $convertToMarkdownString(TRANSFORMERS);
        
        // Clear the editor and add the markdown as plain text
        root.clear();
        const paragraph = $createParagraphNode();
        paragraph.append($createTextNode(markdown));
        root.append(paragraph);
      });
    } else {
      // Convert back from markdown to rich text
      if (savedRichTextState) {
        // If we have saved state, restore it
        editor.setEditorState(savedRichTextState);
      } else {
        // Otherwise convert the current markdown text back to rich text
        editor.update(() => {
          const root = $getRoot();
          const markdownText = root.getTextContent();
          
          // Clear the editor
          root.clear();
          
          try {
            // Convert markdown string back to rich text
            $convertFromMarkdownString(markdownText, TRANSFORMERS);
          } catch (error) {
            console.warn("Error converting markdown to rich text:", error);
            // Fallback: just add as plain text
            const paragraph = $createParagraphNode();
            paragraph.append($createTextNode(markdownText));
            root.append(paragraph);
          }
        });
      }
    }
  }, [markdownMode, editor]);

  return null;
};

export default MarkdownPlugin;