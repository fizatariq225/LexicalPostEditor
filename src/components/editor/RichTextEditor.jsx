import React, { useState, useEffect, useRef } from "react";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { ListItemNode, ListNode } from "@lexical/list";
import { LinkNode } from "@lexical/link";
import { CodeNode, CodeHighlightNode } from "@lexical/code";
import { TableNode, TableCellNode, TableRowNode } from "@lexical/table";
import { TablePlugin } from "@lexical/react/LexicalTablePlugin";
import { $getRoot, $createParagraphNode } from "lexical";
import { $generateHtmlFromNodes } from "@lexical/html";
import Toolbar from "./plugins/ToolbarPlugin";
import OnChangePlugin from "./plugins/OnChangePlugin";
import MarkdownPlugin from "./plugins/MarkdownPlugin";

import { LinkPreviewNode } from "./plugins/LinkPreviewNode";
import { useDispatch } from "react-redux";
import { addPost } from "../../store/postsSlice";
import { v4 as uuidv4 } from "uuid";
import './editor.css';
import PostIcon from "../../assets/myPost.svg";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

const theme = {
  paragraph: "prose-paragraph",
  heading: { h1: "prose-h1", h2: "prose-h2", h3: "prose-h3" },
  quote: "prose-quote",
  list: { nested: { listitem: "prose-list-nested" }, ol: "prose-ol", ul: "prose-ul", listitem: "prose-li" },
  text: { bold: "prose-bold", italic: "prose-italic" },
  code: "prose-code-block",
  link: 'editor-link',
  table: "prose-table",
  tableCell: "prose-table-cell",
  tableRow: "prose-table-row",
  image: "prose-image",

};

function extractContentWithImages(editor) {
  let htmlContent = "";
  let textContent = "";

  editor.getEditorState().read(() => {
    const root = $getRoot();
    textContent = root.getTextContent();
    htmlContent = $generateHtmlFromNodes(editor, null);
  });

  return { htmlContent, textContent };
}

function EditorContent({ initialEditorState, onPost, markdownMode }) {
  const [editor] = useLexicalComposerContext();
  const [isEditorReady, setIsEditorReady] = useState(false);

  useEffect(() => {
    if (editor && !isEditorReady) {
      const initializeEditor = () => {
        try {
          if (initialEditorState) {
            const parsedState = editor.parseEditorState(initialEditorState);
            editor.setEditorState(parsedState);
          }
          setIsEditorReady(true);
        } catch (error) {
          console.error("Error initializing editor:", error);
          setIsEditorReady(true);
        }
      };
      setTimeout(initializeEditor, 100);
    }
  }, [editor, initialEditorState, isEditorReady]);

  useEffect(() => {
    if (editor && isEditorReady) {
      const unregister = editor.registerUpdateListener(({ editorState }) => {
        try {
          const serializedState = JSON.stringify(editorState.toJSON());
          localStorage.setItem("editorState", serializedState);
        } catch (error) {
          console.error("Error saving editor state:", error);
        }
      });
      return () => unregister();
    }
  }, [editor, isEditorReady]);

  const handlePostClick = () => {
    if (!editor) return;

    try {
      const { htmlContent, textContent } = extractContentWithImages(editor);

      if (!textContent.trim() && !htmlContent.includes('<img')) {
        console.log("No content to post");
        return;
      }

      const editorStateJSON = editor.getEditorState().toJSON();

      const newPost = {
        id: uuidv4(),
        content: textContent || "Image post",
        htmlContent: htmlContent,
        editorState: editorStateJSON,
        author: { name: "Fiza Tariq", avatar: "https://images.pexels.com/photos/2218786/pexels-photo-2218786.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop&crop=face" },
        timestamp: new Date().toISOString(),
        likes: 0,
        isLiked: false,
      };

      console.log("Creating post with formatted content:", { textContent, htmlContent, hasImage: htmlContent.includes('<img'), editorState: editorStateJSON });

      onPost(newPost);

      editor.update(() => {
        const root = $getRoot();
        root.clear();
        root.append($createParagraphNode());
        const emptyState = editor.getEditorState();
        localStorage.setItem("editorState", JSON.stringify(emptyState.toJSON()));
      });

    } catch (error) {
      console.error("Error creating post:", error);
    }
  };

  return (

    <div className="editor-content">
      <RichTextPlugin
        contentEditable={<ContentEditable className={`editor-input ${markdownMode ? "markdown-mode" : ""}`} />}
        placeholder={<div className="editor-placeholder">Enter some Rich Text...</div>}
        ErrorBoundary={LexicalErrorBoundary}
      />
      <div className="editor-footer">
        <div className="editor-hint"> <img src={PostIcon} alt="PostIcon" />
          <span> My new Post..</span>
        </div>
        <button onClick={handlePostClick} disabled={!editor || !isEditorReady} className="post-button">
          <svg width="164" height="36" viewBox="0 0 164 36" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="164" height="36" rx="8" fill="#3C0061" />
            <path d="M55.1878 21.255C55.188 20.2253 54.9239 19.2128 54.4208 18.3144C53.9176 17.416 53.1923 16.6618 52.3142 16.124C51.4362 15.5862 50.4347 15.2828 49.4058 15.2428C48.3769 15.2028 47.355 15.4276 46.4378 15.8956L46.4378 11.9581C46.4378 11.1212 46.7575 10.3158 47.3317 9.7069C47.9059 9.09796 48.6911 8.73144 49.5266 8.68234L49.7191 8.67687L54.0941 8.67687L54.0941 13.0519L54.0995 13.2444C54.1467 14.0467 54.4866 14.8039 55.055 15.3722C55.6233 15.9406 56.3805 16.2805 57.1828 16.3277L57.3753 16.3331L61.7503 16.3331L61.7503 20.7081C61.7504 21.5451 61.4306 22.3504 60.8564 22.9593C60.2822 23.5683 59.4971 23.9348 58.6616 23.9839L58.4691 23.9894L54.5316 23.9894C54.9516 23.1691 55.1878 22.2394 55.1878 21.255ZM55.1889 8.78624C55.449 8.87102 55.6909 9.00384 55.902 9.17781L56.0552 9.31781L61.1094 14.372C61.3544 14.617 61.5359 14.9145 61.642 15.2383L57.3753 15.2394L57.2113 15.2339C56.6904 15.1948 56.2008 14.9706 55.8309 14.6019C55.461 14.2332 55.2352 13.7443 55.1944 13.2236L55.1878 13.0519L55.1889 8.78624Z" fill="#FC5200" />
            <path fill-rule="evenodd" clip-rule="evenodd" d="M46.8542 26.3394C47.4879 26.613 48.165 26.7498 48.8855 26.7498C49.6059 26.7498 50.283 26.613 50.9167 26.3394C51.5504 26.0661 52.1016 25.6951 52.5704 25.2263C53.0391 24.7576 53.4101 24.2064 53.6834 23.5727C53.957 22.939 54.0938 22.2619 54.0938 21.5415C54.0938 20.821 53.957 20.1439 53.6834 19.5102C53.4101 18.8765 53.0391 18.3253 52.5704 17.8566C52.1016 17.3878 51.5504 17.0166 50.9167 16.743C50.283 16.4698 49.6059 16.3331 48.8855 16.3331C48.165 16.3331 47.4879 16.4698 46.8542 16.743C46.2205 17.0166 45.6693 17.3878 45.2006 17.8566C44.7318 18.3253 44.3608 18.8765 44.0875 19.5102C43.8139 20.1439 43.6771 20.821 43.6771 21.5415C43.6771 22.2619 43.8139 22.939 44.0875 23.5727C44.3608 24.2064 44.7318 24.7576 45.2006 25.2263C45.6693 25.6951 46.2205 26.0661 46.8542 26.3394ZM51.8282 20.2654L48.1563 23.9373L45.9427 21.7237L46.6719 20.9946L48.1563 22.479L51.099 19.5362L51.8282 20.2654Z" fill="#FC5200" />
            <path d="M73.842 23H72.414V13.62H75.396C77.916 13.62 79.554 14.754 79.554 16.938C79.554 19.178 77.888 20.298 75.466 20.298H73.842V23ZM75.438 14.936H73.842V18.968H75.438C76.978 18.968 78.084 18.366 78.084 16.938C78.084 15.566 77.02 14.936 75.438 14.936ZM84.2241 23.168C82.1521 23.168 80.5561 21.544 80.5561 19.556C80.5561 17.582 82.1661 15.972 84.2241 15.972C86.2961 15.972 87.8641 17.596 87.8641 19.556C87.8641 21.544 86.2821 23.168 84.2241 23.168ZM84.2241 21.852C85.4981 21.852 86.4781 20.816 86.4781 19.57C86.4781 18.31 85.4981 17.274 84.2241 17.274C82.9361 17.274 81.9421 18.31 81.9421 19.57C81.9421 20.816 82.9361 21.852 84.2241 21.852ZM91.876 23.154C90.602 23.154 89.622 22.65 89.09 21.628L90.154 21.04C90.504 21.726 91.064 21.978 91.82 21.978C92.604 21.978 93.206 21.656 93.206 21.054C93.206 19.612 89.272 20.704 89.272 18.086C89.272 16.882 90.336 16 91.834 16C93.108 16 93.976 16.588 94.41 17.386L93.346 17.988C93.052 17.386 92.492 17.176 91.862 17.176C91.218 17.176 90.658 17.512 90.658 18.058C90.658 19.458 94.592 18.436 94.592 21.026C94.592 22.328 93.332 23.154 91.876 23.154ZM99.3836 23.182C97.6756 23.182 96.7656 22.104 96.7656 20.536V17.344H95.4076V16.14H96.7656V14.362H98.1516V16.14H100.784V17.344H98.1516V20.494C98.1516 21.39 98.6836 21.922 99.5096 21.922C99.9576 21.922 100.448 21.754 100.784 21.516V22.79C100.434 23.028 99.8876 23.182 99.3836 23.182ZM106.977 13.62H108.405V23H106.977V13.62ZM113.917 23.182C112.209 23.182 111.299 22.104 111.299 20.536V17.344H109.941V16.14H111.299V14.362H112.685V16.14H115.317V17.344H112.685V20.494C112.685 21.39 113.217 21.922 114.043 21.922C114.491 21.922 114.981 21.754 115.317 21.516V22.79C114.967 23.028 114.421 23.182 113.917 23.182Z" fill="white" />
          </svg>

        </button>
      </div>
    </div>
  );
}

const RichTextEditor = () => {
  const dispatch = useDispatch();
  const [markdownMode, setMarkdownMode] = useState(false);

  const [initialEditorState] = useState(() => {
    try {
      const savedState = localStorage.getItem("editorState");
      return savedState ? JSON.parse(savedState) : null;
    } catch (error) {
      console.error("Error loading saved state:", error);
      return null;
    }
  });

  const initialConfig = {
    namespace: "social-editor",
    theme,
    onError: (error) => console.error("Lexical error:", error),
    nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, LinkNode, LinkPreviewNode, CodeNode, CodeHighlightNode, TableNode, TableCellNode, TableRowNode],
    editorState: null,
  };

  const handlePost = (newPost) => {
    try {
      dispatch(addPost(newPost));
    } catch (error) {
      console.error("Error dispatching post:", error);
    }
  };

  return (
    <div className="editor-container" >
      <LexicalComposer initialConfig={initialConfig}>
        {/* Toolbar */}
        <div className=".toolbar-wrapper">
          <Toolbar markdownMode={markdownMode} setMarkdownMode={setMarkdownMode} />
        </div>

        {/* Editor */}
        <div className="editor-wrapper">
          <HistoryPlugin />
          <div className="editor-input">
            <EditorContent initialEditorState={initialEditorState} onPost={handlePost} markdownMode={markdownMode}
            />
          </div>
          <ListPlugin />
          <LinkPlugin />
          <TablePlugin />
          <MarkdownPlugin markdownMode={markdownMode} />
          <OnChangePlugin onChange={(state) => { }} />
        </div>
      </LexicalComposer>
    </div>

  );
};

export default RichTextEditor;