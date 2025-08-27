import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getSelection,
  $isRangeSelection,
  FORMAT_TEXT_COMMAND,
  UNDO_COMMAND,
  REDO_COMMAND,
  CAN_UNDO_COMMAND,
  CAN_REDO_COMMAND,
  $getNodeByKey,
  SELECTION_CHANGE_COMMAND,
  FORMAT_ELEMENT_COMMAND,
  $getRoot,
  $createParagraphNode,
  $createTextNode,
  $getNearestNodeFromDOMNode,
} from 'lexical';
import { $setBlocksType } from '@lexical/selection';
import { mergeRegister } from '@lexical/utils';
import { $createHeadingNode, $createQuoteNode } from '@lexical/rich-text';
import {
  INSERT_UNORDERED_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  REMOVE_LIST_COMMAND,
} from '@lexical/list';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import { $createLinkNode } from '@lexical/link';
import { useEditor } from '../../../context/EditorContext';
import { $createLinkPreviewNode } from "./LinkPreviewNode";
import StandardLinkModal from './StandardLinkModal';
import PreviewLinkModal from './PreviewLinkModal';
import CustomDropdown from './CustomDropdown';


// Custom type guard for $LinkNode
const isLinkNode = (node) => {
  return node && typeof node.getType === 'function' && node.getType() === 'link' && typeof node.getURL === 'function';
};

const ToolbarPlugin = ({ markdownMode, setMarkdownMode }) => {
  const [editor] = useLexicalComposerContext();
  const [isLink, setIsLink] = useState(false);
  const { editorState } = useEditor();
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikethrough: false,
    code: false,
  });
  const [blockType, setBlockType] = useState('paragraph');
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [showStandardLinkModal, setShowStandardLinkModal] = useState(false);
  const [showPreviewLinkModal, setShowPreviewLinkModal] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [rows, setRows] = useState(5);
  const [cols, setCols] = useState(5);
  const [modalPosition, setModalPosition] = useState({ top: 0, left: 0 });
  const [editLinkData, setEditLinkData] = useState({ url: '', anchor: '', previewTypes: null });

  // Debounced cursor position detection
  const getCursorPosition = useCallback(() => {
    const selection = window.getSelection();
    const editorContainer = document.querySelector('.editor-input');

    if (!editorContainer) {
      // Fallback if editor container not found
      return {
        top: window.innerHeight / 2 - 125, 
        left: window.innerWidth / 2 - 200, 
      };
    }

    const editorRect = editorContainer.getBoundingClientRect();

    // If we have a valid selection with a cursor position
    if (selection && selection.rangeCount > 0 && selection.anchorNode) {
      try {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();

        // Position modal below the cursor/selection
        const position = {
          top: rect.bottom + window.scrollY + 8,
          left: Math.max(rect.left + window.scrollX, 20),
        };

        // Ensure modal stays within viewport
        const modalWidth = 400; 
        const modalHeight = 250; 
        const maxLeft = window.innerWidth - modalWidth - 20;
        const maxTop = window.innerHeight - modalHeight - 20;

        return {
          top: Math.min(Math.max(position.top, 20), maxTop),
          left: Math.min(Math.max(position.left, 20), maxLeft),
        };
      } catch (error) {
        console.warn('Error getting selection rect:', error);
      }
    }

    // Fallback: Position modal in the center of the editor area
    const centerX = editorRect.left + (editorRect.width / 2) - 200;
    const centerY = editorRect.top + (editorRect.height / 3) + window.scrollY;
    // Ensure the modal stays within viewport bounds
    const modalWidth = 400;
    const modalHeight = 250;
    const maxLeft = window.innerWidth - modalWidth - 20;
    const maxTop = window.innerHeight - modalHeight - 20;

    return {
      top: Math.min(Math.max(centerY, editorRect.top + window.scrollY + 20), maxTop),
      left: Math.min(Math.max(centerX, 20), maxLeft),
    };
  }, []);

  // Alternative: You can also create a separate function for button clicks
  const getEditorCenterPosition = useCallback(() => {
    const editorContainer = document.querySelector('.editor-input');

    if (!editorContainer) {
      return {
        top: window.innerHeight / 2 - 125,
        left: window.innerWidth / 2 - 200,
      };
    }

    const editorRect = editorContainer.getBoundingClientRect();
    const modalWidth = 400;
    const modalHeight = 250;

    // Position modal in the center of the editor
    const centerX = editorRect.left + (editorRect.width / 2) - (modalWidth / 2);
    const centerY = editorRect.top + (editorRect.height / 3) + window.scrollY;

    // Ensure modal stays within viewport
    const maxLeft = window.innerWidth - modalWidth - 20;
    const maxTop = window.innerHeight - modalHeight - 20;

    return {
      top: Math.min(Math.max(centerY, editorRect.top + window.scrollY + 20), maxTop),
      left: Math.min(Math.max(centerX, 20), maxLeft),
    };
  }, []);

  const updateCursorPosition = useCallback(() => {
    const debounce = setTimeout(() => {
      setModalPosition(getEditorCenterPosition());
    }, 50);
    return () => clearTimeout(debounce);
  }, [getEditorCenterPosition]);

  const updateToolbar = useCallback(() => {
    if (markdownMode) return; // Don't update toolbar in markdown mode

    editor.read(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        setActiveFormats({
          bold: selection.hasFormat('bold'),
          italic: selection.hasFormat('italic'),
        });

        const anchorNode = selection.anchor.getNode();
        const element = anchorNode.getKey() === 'root' ? anchorNode : anchorNode.getTopLevelElementOrThrow();
        const elementKey = element.getKey();
        const elementDOM = editor.getElementByKey(elementKey);

        if (elementDOM) {
          if (element.getType() === 'list') {
            const parentList = $getNodeByKey(elementKey);
            const type = parentList ? parentList.getListType() : element.getListType();
            setBlockType(type);
          } else {
            const elementType = element.getType();
            if (elementType === 'heading') {
              setBlockType(element.getTag()); 
            } else {
              setBlockType(elementType);
            }
          }
        }

        const node = selection.anchor.getNode();
        const parent = node.getParent();
        setIsLink(isLinkNode(parent) || isLinkNode(node));
      }
      updateCursorPosition();
    });
  }, [editor, updateCursorPosition, markdownMode]);

  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => updateToolbar());
    });
  }, [editor, updateToolbar]);

  useEffect(() => {
    return mergeRegister(
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        () => {
          updateToolbar();
          return false;
        },
        1
      ),
      editor.registerCommand(CAN_UNDO_COMMAND, (payload) => { setCanUndo(payload); return false; }, 1),
      editor.registerCommand(CAN_REDO_COMMAND, (payload) => { setCanRedo(payload); return false; }, 1)
    );
  }, [editor, updateToolbar]);

  useEffect(() => {
    if (markdownMode) return; 

    const handleMouseUp = () => updateCursorPosition();
    const handleKeyUp = () => updateCursorPosition();

    const editorElement = document.querySelector('.editor-input');
    if (editorElement) {
      editorElement.addEventListener('mouseup', handleMouseUp);
      editorElement.addEventListener('keyup', handleKeyUp);
      editorElement.addEventListener('click', (e) => {
        const linkElement = e.target.closest('a');
        if (linkElement) {
          console.log('Clicked element:', linkElement);
          updateCursorPosition();
          editor.read(() => {
            const node = $getNearestNodeFromDOMNode(linkElement);
            console.log('Nearest node:', node);
            if (isLinkNode(node)) {
              const url = node.getURL();
              const anchor = node.getTextContent();

              // Check if this is a preview link node with stored preview types
              let previewTypes = null;
              if (node.__previewTypes) {
                previewTypes = node.__previewTypes;
              } else if (linkElement.dataset.previewTypes) {
                try {
                  previewTypes = JSON.parse(linkElement.dataset.previewTypes);
                } catch (e) {
                  console.warn('Failed to parse preview types:', e);
                }
              }

              console.log('Link data:', { url, anchor, previewTypes });
              setEditLinkData({ url, anchor, previewTypes });
              // setModalPosition(getCursorPosition());
              setModalPosition(getEditorCenterPosition());
              // Open the appropriate modal based on whether it's a preview link
              if (previewTypes) {
                setShowPreviewLinkModal(true);
              } else {
                setShowStandardLinkModal(true);
              }
            } else {
              console.log('Node is not a link node');
            }
          });
        }
      });

      return () => {
        editorElement.removeEventListener('mouseup', handleMouseUp);
        editorElement.removeEventListener('keyup', handleKeyUp);
        editorElement.removeEventListener('click', (e) => { });
      };
    }
  }, [updateCursorPosition, getCursorPosition, markdownMode]);

  const undo = () => editor.dispatchCommand(UNDO_COMMAND, undefined);
  const redo = () => editor.dispatchCommand(REDO_COMMAND, undefined);

  const formatText = (format) => editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);

  const formatBlock = (type) => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        switch (type) {
          case 'h1':
          case 'h2':
          case 'h3':
            $setBlocksType(selection, () => $createHeadingNode(type));
            break;
          case 'quote':
            $setBlocksType(selection, () => $createQuoteNode());
            break;
          case 'paragraph':
            $setBlocksType(selection, () => $createParagraphNode());
            break;
          case 'bullet':
            editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
            break;
          case 'number':
            editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
            break;
        }
      }
    });
    setBlockType(type);
  };

  const handleInsertLink = (data) => {
    const { url, anchor } = data;
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        const anchorNode = selection.anchor.getNode();
        const linkNode = isLinkNode(anchorNode) ? anchorNode : isLinkNode(anchorNode.getParent()) ? anchorNode.getParent() : null;

        if (linkNode && editLinkData.url && editLinkData.url === url) {
          // Update existing link
          linkNode.setURL(url);
          linkNode.getChildren().forEach(child => {
            if (child.getType() === 'text') {
              child.setTextContent(anchor || url);
            }
          });
        } else {
          // Insert new link
          selection.removeText();
          const newLinkNode = $createLinkNode(url);
          newLinkNode.append($createTextNode(anchor || url));
          selection.insertNodes([newLinkNode]);
        }
      } else {
        // Insert new link at cursor
        const newLinkNode = $createLinkNode(url);
        newLinkNode.append($createTextNode(anchor || url));
        $insertNodes([newLinkNode]);
      }
    });
    setShowStandardLinkModal(false);
    setEditLinkData({ url: '', anchor: '', previewTypes: null }); 
  };

 const handleInsertPreviewLink = (data) => {
    const { url, previewType, imageMode, imageUrl, filePreview } = data;
    

    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        let src = url;
        if (previewType === 'image') {
          src = imageMode === 'upload' ? filePreview : (imageUrl || url);
        }
        const previewNode = $createLinkPreviewNode(url, src, previewType);
        selection.insertNodes([previewNode]);
      }
    });
    
    // Close modal and reset data
    setShowPreviewLinkModal(false);
    setEditLinkData({ url: '', anchor: '', previewTypes: null });
  };

  const handleConvertToPreview = (url) => {
    setShowStandardLinkModal(false);
    // setModalPosition(getCursorPosition());
    setModalPosition(getEditorCenterPosition());
    setTimeout(() => setShowPreviewLinkModal(true), 50);
  };

  const handleConvertToStandard = (url, anchor) => {
    setShowPreviewLinkModal(false);
    // setModalPosition(getCursorPosition());
    setModalPosition(getEditorCenterPosition());
    setTimeout(() => setShowStandardLinkModal(true), 50);
  };

  const insertTable = () => setShowTableModal(true);

  const handleInsertTableConfirm = () => {
    if (rows < 1 || cols < 1) {
      alert('Rows and columns must be at least 1.');
      return;
    }

    editor.dispatchCommand(INSERT_TABLE_COMMAND, { columns: cols, rows: rows, includeHeaders: false });

    editor.update(() => {
      const root = $getRoot();
      const tableNode = root.getLastChild();
      if (tableNode) {
        const rows = tableNode.getChildren();
        if (rows.length > 0) {
          const firstRow = rows[0];
          firstRow.getChildren().forEach((cellNode) => {
            const paragraph = cellNode.getFirstChild();
            if (paragraph) paragraph.setFormat('bold');
          });
        }
        rows.forEach((row) => {
          const firstCell = row.getFirstChild();
          if (firstCell) {
            const paragraph = firstCell.getFirstChild();
            if (paragraph) paragraph.setFormat('bold');
          }
        });
      }
    });

    setShowTableModal(false);
  };

  const insertList = (listType) => {
    if (blockType !== listType) {
      if (listType === 'bullet') editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
      else editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
    } else {
      editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
    }
  };

  const toggleMarkdown = () => {
    setMarkdownMode(!markdownMode);
  };

  const handleStandardLinkClick = () => {
    setEditLinkData({ url: '', anchor: '', previewTypes: null }); 
    setModalPosition(getCursorPosition());
    setModalPosition(getEditorCenterPosition());
    setShowStandardLinkModal(true);
  };

  const handlePreviewLinkClick = () => {
    setEditLinkData({ url: '', anchor: '', previewTypes: null });
    setModalPosition(getCursorPosition());
    setModalPosition(getEditorCenterPosition());
    setShowPreviewLinkModal(true);
  };

  const options = [
    {
      value: 'paragraph', label: 'Normal', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M3.60059 7.19971H20.4006M3.60059 11.9997H20.4006M3.60059 16.7997H10.8006" stroke="#444444" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    },
    {
      value: 'h1', label: 'Heading 1', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path fill-rule="evenodd" clip-rule="evenodd" d="M21 6.375C20.9998 6.15827 20.9369 5.94622 20.8191 5.76435C20.7012 5.58248 20.5333 5.43852 20.3356 5.34979C20.1378 5.26107 19.9187 5.23135 19.7045 5.2642C19.4902 5.29706 19.2901 5.39109 19.128 5.535L15.753 8.535C15.5437 8.73662 15.4206 9.0114 15.4094 9.30178C15.3982 9.59216 15.4998 9.87561 15.6929 10.0928C15.886 10.3099 16.1556 10.4439 16.4453 10.4667C16.735 10.4895 17.0223 10.3993 17.247 10.215L18.75 8.88V17.625C18.75 17.9234 18.8685 18.2095 19.0795 18.4205C19.2905 18.6315 19.5766 18.75 19.875 18.75C20.1734 18.75 20.4595 18.6315 20.6705 18.4205C20.8815 18.2095 21 17.9234 21 17.625V6.375ZM3.75 6.375C3.75 6.07663 3.63147 5.79048 3.4205 5.5795C3.20952 5.36853 2.92337 5.25 2.625 5.25C2.32663 5.25 2.04048 5.36853 1.8295 5.5795C1.61853 5.79048 1.5 6.07663 1.5 6.375V17.619C1.5 17.9174 1.61853 18.2035 1.8295 18.4145C2.04048 18.6255 2.32663 18.744 2.625 18.744C2.92337 18.744 3.20952 18.6255 3.4205 18.4145C3.63147 18.2035 3.75 17.9174 3.75 17.619V13.125H9.75V17.619C9.75 17.9174 9.86853 18.2035 10.0795 18.4145C10.2905 18.6255 10.5766 18.744 10.875 18.744C11.1734 18.744 11.4595 18.6255 11.6705 18.4145C11.8815 18.2035 12 17.9174 12 17.619V6.375C12 6.07663 11.8815 5.79048 11.6705 5.5795C11.4595 5.36853 11.1734 5.25 10.875 5.25C10.5766 5.25 10.2905 5.36853 10.0795 5.5795C9.86853 5.79048 9.75 6.07663 9.75 6.375V10.875H3.75V6.375Z" fill="#444444" />
      </svg>
    },
    {
      value: 'h2', label: 'Heading 2', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path fill-rule="evenodd" clip-rule="evenodd" d="M3.75 6.375C3.75 6.07663 3.63147 5.79048 3.4205 5.57951C3.20952 5.36853 2.92337 5.25 2.625 5.25C2.32663 5.25 2.04048 5.36853 1.8295 5.57951C1.61853 5.79048 1.5 6.07663 1.5 6.375V17.619C1.5 17.9174 1.61853 18.2035 1.8295 18.4145C2.04048 18.6255 2.32663 18.744 2.625 18.744C2.92337 18.744 3.20952 18.6255 3.4205 18.4145C3.63147 18.2035 3.75 17.9174 3.75 17.619V13.125H9.75V17.619C9.75 17.9174 9.86853 18.2035 10.0795 18.4145C10.2905 18.6255 10.5766 18.744 10.875 18.744C11.1734 18.744 11.4595 18.6255 11.6705 18.4145C11.8815 18.2035 12 17.9174 12 17.619V6.375C12 6.07663 11.8815 5.79048 11.6705 5.57951C11.4595 5.36853 11.1734 5.25 10.875 5.25C10.5766 5.25 10.2905 5.36853 10.0795 5.57951C9.86853 5.79048 9.75 6.07663 9.75 6.375V10.875H3.75V6.375ZM16.3545 9.0495C16.4652 8.60695 16.7206 8.2141 17.0802 7.93335C17.4397 7.65261 17.8828 7.50008 18.339 7.5H18.678C19.0108 7.49959 19.3355 7.60254 19.6073 7.79463C19.879 7.98672 20.0844 8.25847 20.1951 8.57232C20.3057 8.88618 20.3162 9.22665 20.225 9.54671C20.1338 9.86676 19.9455 10.1506 19.686 10.359L14.271 14.718C13.9048 15.0117 13.6389 15.4119 13.51 15.8632C13.3812 16.3146 13.3957 16.7949 13.5517 17.2376C13.7077 17.6804 13.9974 18.0637 14.3807 18.3347C14.764 18.6056 15.2221 18.7507 15.6915 18.75H21.375C21.6734 18.75 21.9595 18.6315 22.1705 18.4205C22.3815 18.2095 22.5 17.9234 22.5 17.625C22.5 17.3266 22.3815 17.0405 22.1705 16.8295C21.9595 16.6185 21.6734 16.5 21.375 16.5H15.6855L15.681 16.4955L15.6765 16.4895V16.4835L15.6781 16.4768L15.6825 16.4715L21.0975 12.111C21.7195 11.6105 22.1708 10.9293 22.3891 10.1614C22.6075 9.39355 22.5822 8.57682 22.3167 7.82394C22.0512 7.07105 21.5586 6.41911 20.9069 5.95808C20.2551 5.49704 19.4763 5.24964 18.678 5.25H18.339C16.368 5.25 14.649 6.591 14.172 8.505L14.115 8.727C14.0791 8.8704 14.0719 9.01946 14.0937 9.16567C14.1154 9.31188 14.1657 9.45237 14.2418 9.57912C14.3179 9.70587 14.4181 9.8164 14.5369 9.9044C14.6557 9.9924 14.7906 10.0561 14.934 10.092C15.0774 10.1279 15.2265 10.1351 15.3727 10.1133C15.5189 10.0916 15.6594 10.0413 15.7861 9.9652C15.9129 9.88915 16.0234 9.78888 16.1114 9.67011C16.1994 9.55134 16.2631 9.4164 16.299 9.273L16.3545 9.0495Z" fill="#444444" />
      </svg>
    },
    {
      value: 'h3', label: 'Heading 3', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path fill-rule="evenodd" clip-rule="evenodd" d="M3.75 6.375C3.75 6.07663 3.63147 5.79048 3.4205 5.5795C3.20952 5.36853 2.92337 5.25 2.625 5.25C2.32663 5.25 2.04048 5.36853 1.8295 5.5795C1.61853 5.79048 1.5 6.07663 1.5 6.375V17.619C1.5 17.9174 1.61853 18.2035 1.8295 18.4145C2.04048 18.6255 2.32663 18.744 2.625 18.744C2.92337 18.744 3.20952 18.6255 3.4205 18.4145C3.63147 18.2035 3.75 17.9174 3.75 17.619V13.125H9.75V17.619C9.75 17.9174 9.86853 18.2035 10.0795 18.4145C10.2905 18.6255 10.5766 18.744 10.875 18.744C11.1734 18.744 11.4595 18.6255 11.6705 18.4145C11.8815 18.2035 12 17.9174 12 17.619V6.375C12 6.07663 11.8815 5.79048 11.6705 5.5795C11.4595 5.36853 11.1734 5.25 10.875 5.25C10.5766 5.25 10.2905 5.36853 10.0795 5.5795C9.86853 5.79048 9.75 6.07663 9.75 6.375V10.875H3.75V6.375ZM15.921 8.619C16.224 7.863 16.956 7.368 17.769 7.368H18.189C18.5255 7.36797 18.851 7.48831 19.1066 7.70729C19.3621 7.92626 19.5309 8.22943 19.5825 8.562L19.623 8.832C19.6907 9.27106 19.5865 9.71933 19.3319 10.0834C19.0773 10.4475 18.6921 10.6994 18.2565 10.7865L17.0565 11.0265C16.8168 11.0765 16.604 11.2134 16.4591 11.4108C16.3141 11.6082 16.2472 11.8521 16.2712 12.0959C16.2952 12.3396 16.4084 12.5658 16.5891 12.7311C16.7697 12.8964 17.0051 12.9892 17.25 12.9915H19.065C19.2566 12.9913 19.4459 13.0322 19.6202 13.1117C19.7945 13.1911 19.9497 13.3071 20.0752 13.4518C20.2007 13.5965 20.2936 13.7666 20.3476 13.9504C20.4015 14.1342 20.4153 14.3274 20.388 14.517C20.3107 15.0521 20.0623 15.5478 19.6801 15.9301C19.2978 16.3123 18.8021 16.5607 18.267 16.638L18.1125 16.6605C17.5728 16.7367 17.0225 16.6488 16.5335 16.408C16.0444 16.1672 15.6392 15.7848 15.3705 15.3105L15.3435 15.261C15.2108 15.0377 14.996 14.8752 14.7449 14.8084C14.4939 14.7417 14.2267 14.776 14.0006 14.9039C13.7746 15.0318 13.6076 15.2433 13.5356 15.4929C13.4636 15.7424 13.4923 16.0103 13.6155 16.239L13.6425 16.287C14.1072 17.1095 14.8091 17.7726 15.6566 18.1898C16.5042 18.607 17.4578 18.7589 18.393 18.6255L18.5475 18.603C19.5081 18.4657 20.3983 18.0206 21.0845 17.3345C21.7706 16.6483 22.2157 15.7581 22.353 14.7975C22.4468 14.1486 22.3461 13.4865 22.0637 12.8948C21.7812 12.3031 21.3296 11.8085 20.766 11.4735C21.1044 11.0693 21.3526 10.5976 21.4941 10.0898C21.6355 9.58204 21.6671 9.04992 21.5865 8.529L21.5445 8.2605C21.4221 7.4586 21.0162 6.72717 20.4005 6.19901C19.7849 5.67085 19.0002 5.38097 18.189 5.382H17.769C16.9746 5.38216 16.1986 5.62031 15.5408 6.06574C14.8831 6.51117 14.374 7.14344 14.079 7.881C14.0242 8.00308 13.9946 8.13498 13.9921 8.26878C13.9895 8.40257 14.0141 8.5355 14.0642 8.65958C14.1143 8.78366 14.189 8.89633 14.2837 8.99082C14.3785 9.08531 14.4914 9.15967 14.6156 9.20944C14.7398 9.25921 14.8728 9.28336 15.0066 9.28044C15.1404 9.27751 15.2722 9.24758 15.3941 9.19243C15.5161 9.13728 15.6256 9.05805 15.7161 8.95951C15.8067 8.86097 15.8763 8.74515 15.921 8.619Z" fill="#444444" />
      </svg>
    },
    {
      value: 'bullet', label: 'Bullet List', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4.5 7.125C4.89782 7.125 5.27936 6.96696 5.56066 6.68566C5.84196 6.40436 6 6.02282 6 5.625C6 5.22718 5.84196 4.84564 5.56066 4.56434C5.27936 4.28304 4.89782 4.125 4.5 4.125C4.10218 4.125 3.72064 4.28304 3.43934 4.56434C3.15804 4.84564 3 5.22718 3 5.625C3 6.02282 3.15804 6.40436 3.43934 6.68566C3.72064 6.96696 4.10218 7.125 4.5 7.125ZM9.375 4.5C9.07663 4.5 8.79048 4.61853 8.5795 4.8295C8.36853 5.04048 8.25 5.32663 8.25 5.625C8.25 5.92337 8.36853 6.20952 8.5795 6.4205C8.79048 6.63147 9.07663 6.75 9.375 6.75H19.875C20.1734 6.75 20.4595 6.63147 20.6705 6.4205C20.8815 6.20952 21 5.92337 21 5.625C21 5.32663 20.8815 5.04048 20.6705 4.8295C20.4595 4.61853 20.1734 4.5 19.875 4.5H9.375ZM9.375 10.875C9.07663 10.875 8.79048 10.9935 8.5795 11.2045C8.36853 11.4155 8.25 11.7016 8.25 12C8.25 12.2984 8.36853 12.5845 8.5795 12.7955C8.79048 13.0065 9.07663 13.125 9.375 13.125H19.875C20.1734 13.125 20.4595 13.0065 20.6705 12.7955C20.8815 12.5845 21 12.2984 21 12C21 11.7016 20.8815 11.4155 20.6705 11.2045C20.4595 10.9935 20.1734 10.875 19.875 10.875H9.375ZM9.375 17.25C9.07663 17.25 8.79048 17.3685 8.5795 17.5795C8.36853 17.7905 8.25 18.0766 8.25 18.375C8.25 18.6734 8.36853 18.9595 8.5795 19.1705C8.79048 19.3815 9.07663 19.5 9.375 19.5H19.875C20.1734 19.5 20.4595 19.3815 20.6705 19.1705C20.8815 18.9595 21 18.6734 21 18.375C21 18.0766 20.8815 17.7905 20.6705 17.5795C20.4595 17.3685 20.1734 17.25 19.875 17.25H9.375ZM6 18.375C6 18.7728 5.84196 19.1544 5.56066 19.4357C5.27936 19.717 4.89782 19.875 4.5 19.875C4.10218 19.875 3.72064 19.717 3.43934 19.4357C3.15804 19.1544 3 18.7728 3 18.375C3 17.9772 3.15804 17.5956 3.43934 17.3143C3.72064 17.033 4.10218 16.875 4.5 16.875C4.89782 16.875 5.27936 17.033 5.56066 17.3143C5.84196 17.5956 6 17.9772 6 18.375ZM4.5 13.5C4.89782 13.5 5.27936 13.342 5.56066 13.0607C5.84196 12.7794 6 12.3978 6 12C6 11.6022 5.84196 11.2206 5.56066 10.9393C5.27936 10.658 4.89782 10.5 4.5 10.5C4.10218 10.5 3.72064 10.658 3.43934 10.9393C3.15804 11.2206 3 11.6022 3 12C3 12.3978 3.15804 12.7794 3.43934 13.0607C3.72064 13.342 4.10218 13.5 4.5 13.5Z" fill="#444444" />
      </svg>
    },
    {
      value: 'number', label: 'Numbered List', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M9.375 4.5C9.07663 4.5 8.79048 4.61853 8.5795 4.8295C8.36853 5.04048 8.25 5.32663 8.25 5.625C8.25 5.92337 8.36853 6.20952 8.5795 6.4205C8.79048 6.63147 9.07663 6.75 9.375 6.75H19.875C20.1734 6.75 20.4595 6.63147 20.6705 6.4205C20.8815 6.20952 21 5.92337 21 5.625C21 5.32663 20.8815 5.04048 20.6705 4.8295C20.4595 4.61853 20.1734 4.5 19.875 4.5H9.375ZM9.375 10.875C9.07663 10.875 8.79048 10.9935 8.5795 11.2045C8.36853 11.4155 8.25 11.7016 8.25 12C8.25 12.2984 8.36853 12.5845 8.5795 12.7955C8.79048 13.0065 9.07663 13.125 9.375 13.125H19.875C20.1734 13.125 20.4595 13.0065 20.6705 12.7955C20.8815 12.5845 21 12.2984 21 12C21 11.7016 20.8815 11.4155 20.6705 11.2045C20.4595 10.9935 20.1734 10.875 19.875 10.875H9.375ZM9.375 17.25C9.07663 17.25 8.79048 17.3685 8.5795 17.5795C8.36853 17.7905 8.25 18.0766 8.25 18.375C8.25 18.6734 8.36853 18.9595 8.5795 19.1705C8.79048 19.3815 9.07663 19.5 9.375 19.5H19.875C20.1734 19.5 20.4595 19.3815 20.6705 19.1705C20.8815 18.9595 21 18.6734 21 18.375C21 18.0766 20.8815 17.7905 20.6705 17.5795C20.4595 17.3685 20.1734 17.25 19.875 17.25H9.375Z" fill="#444444" />
        <path d="M2.99023 15.7461H4.11523C4.4136 15.7461 4.69975 15.8646 4.91073 16.0756C5.12171 16.2866 5.24023 16.5727 5.24023 16.8711C5.24023 17.1695 5.12171 17.4556 4.91073 17.6666C4.69975 17.8776 4.4136 17.9961 4.11523 17.9961H3.74023M3.74023 17.9941H4.11523C4.4136 17.9941 4.69975 18.1126 4.91073 18.3236C5.12171 18.5346 5.24023 18.8207 5.24023 19.1191C5.24023 19.4175 5.12171 19.7036 4.91073 19.9146C4.69975 20.1256 4.4136 20.2441 4.11523 20.2441H2.99023" stroke="#444444" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M3.32005 10.0719C3.42348 9.96316 3.54763 9.87619 3.68518 9.81614C3.82273 9.75609 3.9709 9.72417 4.12098 9.72226C4.27105 9.72035 4.41999 9.74849 4.55903 9.80502C4.69806 9.86155 4.82438 9.94533 4.93054 10.0514C5.0367 10.1575 5.12056 10.2838 5.17718 10.4228C5.23379 10.5618 5.26203 10.7107 5.26021 10.8608C5.2584 11.0109 5.22657 11.159 5.1666 11.2966C5.10664 11.4342 5.01975 11.5584 4.91105 11.6619L3.08105 13.4919H5.24105" stroke="#444444" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M4.11723 7.49479V3.74479H2.99023M2.99023 7.49479H4.11523H5.24023" stroke="#444444" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    },
    {
      value: 'quote', label: 'Quote', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M21 3C21.2652 3 21.5196 3.10536 21.7071 3.29289C21.8946 3.48043 22 3.73478 22 4V18C22 18.2652 21.8946 18.5196 21.7071 18.7071C21.5196 18.8946 21.2652 19 21 19H6.455L2 22.5V4C2 3.73478 2.10536 3.48043 2.29289 3.29289C2.48043 3.10536 2.73478 3 3 3H21ZM20 5H4V18.385L5.763 17H20V5ZM10.515 7.412L10.962 8.1C9.294 9.003 9.323 10.452 9.323 10.765C9.478 10.743 9.641 10.74 9.803 10.755C10.2413 10.7917 10.6499 10.9912 10.9485 11.3142C11.247 11.6372 11.4138 12.0602 11.416 12.5C11.416 12.9641 11.2316 13.4092 10.9034 13.7374C10.5752 14.0656 10.1301 14.25 9.666 14.25C9.129 14.25 8.616 14.005 8.292 13.66C7.777 13.114 7.5 12.5 7.5 11.505C7.5 9.755 8.728 8.187 10.515 7.412ZM15.515 7.412L15.962 8.1C14.294 9.003 14.323 10.452 14.323 10.765C14.478 10.743 14.641 10.74 14.803 10.755C15.2413 10.7917 15.6499 10.9912 15.9485 11.3142C16.247 11.6372 16.4138 12.0602 16.416 12.5C16.416 12.9641 16.2316 13.4092 15.9034 13.7374C15.5752 14.0656 15.1301 14.25 14.666 14.25C14.129 14.25 13.616 14.005 13.292 13.66C12.777 13.114 12.5 12.5 12.5 11.505C12.5 9.755 13.728 8.187 15.515 7.412Z" fill="#444444" />
      </svg>
    },
  ];

  //  undo/redo and markdown toggle in markdown mode
  if (markdownMode) {
    return (
      <div className="editor-toolbar markdown-toolbar" style={{
      display: 'flex',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}>
        <div className="toolbar-groupMarkdown" style={{ display: 'flex', gap: '1px' }}>
          <button onClick={undo} disabled={!canUndo} className="toolbar-button" title="Undo">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M7 5.25C7.41421 5.25 7.75 5.58579 7.75 6V7.5202C8.38888 6.9661 9.13519 6.5408 9.94836 6.27418C11.2484 5.84792 12.6508 5.84968 13.9498 6.27919C15.2487 6.70871 16.3758 7.54335 17.1654 8.66059C17.9551 9.77782 18.3658 11.1188 18.3372 12.4866C18.3086 13.8544 17.8422 15.1771 17.0065 16.2603C16.1709 17.3436 15.0099 18.1304 13.6941 18.5052C12.3784 18.8801 10.9771 18.8232 9.69601 18.343C8.41493 17.8627 7.32156 16.9845 6.57641 15.8371C6.35081 15.4897 6.44954 15.0252 6.79693 14.7996C7.14432 14.574 7.60881 14.6727 7.83441 15.0201C8.40484 15.8984 9.24183 16.5708 10.2225 16.9384C11.2032 17.306 12.2759 17.3496 13.2832 17.0626C14.2904 16.7757 15.1792 16.1734 15.8189 15.3441C16.4586 14.5149 16.8156 13.5024 16.8375 12.4553C16.8594 11.4082 16.545 10.3816 15.9405 9.52636C15.336 8.67109 14.4733 8.03216 13.4789 7.70336C12.4845 7.37456 11.4109 7.37321 10.4157 7.69951C9.73287 7.9234 9.11163 8.29345 8.59297 8.77945H10.5294C10.9437 8.77945 11.2794 9.11523 11.2794 9.52945C11.2794 9.94366 10.9437 10.2794 10.5294 10.2794H7C6.58579 10.2794 6.25 9.94366 6.25 9.52945V6C6.25 5.58579 6.58579 5.25 7 5.25Z" fill="#444444" />
            </svg>

          </button>
          <button onClick={redo} disabled={!canRedo} className="toolbar-button" title="Redo">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M18 5.25C17.5858 5.25 17.25 5.58579 17.25 6V7.5202C16.6111 6.9661 15.8648 6.5408 15.0516 6.27418C13.7516 5.84792 12.3492 5.84968 11.0502 6.27919C9.75125 6.70871 8.62421 7.54335 7.83456 8.66059C7.0449 9.77782 6.63422 11.1188 6.66283 12.4866C6.69143 13.8544 7.1578 15.1771 7.99347 16.2603C8.82913 17.3436 9.99008 18.1304 11.3059 18.5052C12.6216 18.8801 14.0229 18.8232 15.304 18.343C16.5851 17.8627 17.6784 16.9845 18.4236 15.8371C18.6492 15.4897 18.5505 15.0252 18.2031 14.7996C17.8557 14.574 17.3912 14.6727 17.1656 15.0201C16.5952 15.8984 15.7582 16.5708 14.7775 16.9384C13.7968 17.306 12.7241 17.3496 11.7168 17.0626C10.7096 16.7757 9.82085 16.1734 9.18113 15.3441C8.54141 14.5149 8.18439 13.5024 8.1625 12.4553C8.1406 11.4082 8.45498 10.3816 9.05948 9.52636C9.66398 8.67109 10.5267 8.03216 11.5211 7.70336C12.5155 7.37456 13.5891 7.37321 14.5843 7.69951C15.2671 7.9234 15.8884 8.29345 16.407 8.77945H14.4706C14.0563 8.77945 13.7206 9.11523 13.7206 9.52945C13.7206 9.94366 14.0563 10.2794 14.4706 10.2794H18C18.4142 10.2794 18.75 9.94366 18.75 9.52945V6C18.75 5.58579 18.4142 5.25 18 5.25Z" fill="#444444" />
            </svg>

          </button>
        </div>
        <div className="toolbar-groupMarkdown" style={{ color: 'gray', flex: 1, display: 'flex',  justifyContent: 'center', }}>Markdown View</div>
        <div className="toolbar-groupMarkdown" style={{display: 'flex', justifyContent: 'flex-end' }}>
          <button className={`toolbar-button ${markdownMode ? 'active' : ''}`} onClick={toggleMarkdown} title="Markdown">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M19.8 5H4.2C3.88174 5 3.57652 5.12643 3.35147 5.35147C3.12643 5.57652 3 5.88174 3 6.2V17.8C3 18.1183 3.12643 18.4235 3.35147 18.6485C3.57652 18.8736 3.88174 19 4.2 19H19.8C20.1183 19 20.4235 18.8736 20.6485 18.6485C20.8736 18.4235 21 18.1183 21 17.8V6.2C21 5.88174 20.8736 5.57652 20.6485 5.35147C20.4235 5.12643 20.1183 5 19.8 5ZM12 13.8C12 13.9591 11.9368 14.1117 11.8243 14.2243C11.7117 14.3368 11.5591 14.4 11.4 14.4C11.2409 14.4 11.0883 14.3368 10.9757 14.2243C10.8632 14.1117 10.8 13.9591 10.8 13.8V11.6483L9.4245 13.0245C9.36878 13.0803 9.3026 13.1245 9.22976 13.1547C9.15693 13.1849 9.07885 13.2005 9 13.2005C8.92115 13.2005 8.84307 13.1849 8.77024 13.1547C8.6974 13.1245 8.63122 13.0803 8.5755 13.0245L7.2 11.6483V13.8C7.2 13.9591 7.13679 14.1117 7.02426 14.2243C6.91174 14.3368 6.75913 14.4 6.6 14.4C6.44087 14.4 6.28826 14.3368 6.17574 14.2243C6.06321 14.1117 6 13.9591 6 13.8V10.2C5.99991 10.0813 6.03505 9.96517 6.10097 9.86641C6.16689 9.76765 6.26063 9.69068 6.37033 9.64523C6.48002 9.59977 6.60073 9.58789 6.71718 9.61108C6.83364 9.63427 6.94059 9.69149 7.0245 9.7755L9 11.7518L10.9755 9.7755C11.0594 9.69149 11.1664 9.63427 11.2828 9.61108C11.3993 9.58789 11.52 9.59977 11.6297 9.64523C11.7394 9.69068 11.8331 9.76765 11.899 9.86641C11.965 9.96517 12.0001 10.0813 12 10.2V13.8ZM17.8245 12.4245L16.0245 14.2245C15.9688 14.2803 15.9026 14.3245 15.8298 14.3547C15.7569 14.3849 15.6788 14.4005 15.6 14.4005C15.5212 14.4005 15.4431 14.3849 15.3702 14.3547C15.2974 14.3245 15.2312 14.2803 15.1755 14.2245L13.3755 12.4245C13.2629 12.3119 13.1997 12.1592 13.1997 12C13.1997 11.8408 13.2629 11.6881 13.3755 11.5755C13.4881 11.4629 13.6408 11.3997 13.8 11.3997C13.9592 11.3997 14.1119 11.4629 14.2245 11.5755L15 12.3518V10.2C15 10.0409 15.0632 9.88826 15.1757 9.77574C15.2883 9.66321 15.4409 9.6 15.6 9.6C15.7591 9.6 15.9117 9.66321 16.0243 9.77574C16.1368 9.88826 16.2 10.0409 16.2 10.2V12.3518L16.9755 11.5755C17.0312 11.5198 17.0974 11.4755 17.1703 11.4454C17.2431 11.4152 17.3212 11.3997 17.4 11.3997C17.4788 11.3997 17.5569 11.4152 17.6297 11.4454C17.7026 11.4755 17.7688 11.5198 17.8245 11.5755C17.8802 11.6312 17.9245 11.6974 17.9546 11.7703C17.9848 11.8431 18.0003 11.9212 18.0003 12C18.0003 12.0788 17.9848 12.1569 17.9546 12.2297C17.9245 12.3026 17.8802 12.3688 17.8245 12.4245Z" fill="#444444" />
            </svg>

          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="editor-toolbar">
      <div className="toolbar-group">
        <CustomDropdown
          value={blockType}
          options={options}
          onChange={(e) => {
            const value = e.target.value;
            if (value === 'bullet' || value === 'number') {
              insertList(value);
              setBlockType(value);
            } else {
              formatBlock(value);
            }
          }}
        />
      </div>
      <div className="toolbar-group">
        <button onClick={undo} disabled={!canUndo} className="toolbar-button" title="Undo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M7 5.25C7.41421 5.25 7.75 5.58579 7.75 6V7.5202C8.38888 6.9661 9.13519 6.5408 9.94836 6.27418C11.2484 5.84792 12.6508 5.84968 13.9498 6.27919C15.2487 6.70871 16.3758 7.54335 17.1654 8.66059C17.9551 9.77782 18.3658 11.1188 18.3372 12.4866C18.3086 13.8544 17.8422 15.1771 17.0065 16.2603C16.1709 17.3436 15.0099 18.1304 13.6941 18.5052C12.3784 18.8801 10.9771 18.8232 9.69601 18.343C8.41493 17.8627 7.32156 16.9845 6.57641 15.8371C6.35081 15.4897 6.44954 15.0252 6.79693 14.7996C7.14432 14.574 7.60881 14.6727 7.83441 15.0201C8.40484 15.8984 9.24183 16.5708 10.2225 16.9384C11.2032 17.306 12.2759 17.3496 13.2832 17.0626C14.2904 16.7757 15.1792 16.1734 15.8189 15.3441C16.4586 14.5149 16.8156 13.5024 16.8375 12.4553C16.8594 11.4082 16.545 10.3816 15.9405 9.52636C15.336 8.67109 14.4733 8.03216 13.4789 7.70336C12.4845 7.37456 11.4109 7.37321 10.4157 7.69951C9.73287 7.9234 9.11163 8.29345 8.59297 8.77945H10.5294C10.9437 8.77945 11.2794 9.11523 11.2794 9.52945C11.2794 9.94366 10.9437 10.2794 10.5294 10.2794H7C6.58579 10.2794 6.25 9.94366 6.25 9.52945V6C6.25 5.58579 6.58579 5.25 7 5.25Z" fill="#444444" />
          </svg>

        </button>
        <button onClick={redo} disabled={!canRedo} className="toolbar-button" title="Redo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M18 5.25C17.5858 5.25 17.25 5.58579 17.25 6V7.5202C16.6111 6.9661 15.8648 6.5408 15.0516 6.27418C13.7516 5.84792 12.3492 5.84968 11.0502 6.27919C9.75125 6.70871 8.62421 7.54335 7.83456 8.66059C7.0449 9.77782 6.63422 11.1188 6.66283 12.4866C6.69143 13.8544 7.1578 15.1771 7.99347 16.2603C8.82913 17.3436 9.99008 18.1304 11.3059 18.5052C12.6216 18.8801 14.0229 18.8232 15.304 18.343C16.5851 17.8627 17.6784 16.9845 18.4236 15.8371C18.6492 15.4897 18.5505 15.0252 18.2031 14.7996C17.8557 14.574 17.3912 14.6727 17.1656 15.0201C16.5952 15.8984 15.7582 16.5708 14.7775 16.9384C13.7968 17.306 12.7241 17.3496 11.7168 17.0626C10.7096 16.7757 9.82085 16.1734 9.18113 15.3441C8.54141 14.5149 8.18439 13.5024 8.1625 12.4553C8.1406 11.4082 8.45498 10.3816 9.05948 9.52636C9.66398 8.67109 10.5267 8.03216 11.5211 7.70336C12.5155 7.37456 13.5891 7.37321 14.5843 7.69951C15.2671 7.9234 15.8884 8.29345 16.407 8.77945H14.4706C14.0563 8.77945 13.7206 9.11523 13.7206 9.52945C13.7206 9.94366 14.0563 10.2794 14.4706 10.2794H18C18.4142 10.2794 18.75 9.94366 18.75 9.52945V6C18.75 5.58579 18.4142 5.25 18 5.25Z" fill="#444444" />
          </svg>

        </button>
      </div>
      <div className="toolbar-group">
        <button
          onClick={() => formatText('bold')}
          className={`toolbar-button ${activeFormats.bold ? 'active' : ''}`}
          title="Bold"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M5.00018 3H9.50018C10.1427 3.0002 10.7728 3.17723 11.3215 3.51171C11.8701 3.84618 12.3161 4.32519 12.6106 4.89627C12.9052 5.46734 13.0369 6.10846 12.9913 6.7494C12.9457 7.39033 12.7246 8.00636 12.3522 8.53C12.9981 8.93183 13.4955 9.53322 13.769 10.2431C14.0424 10.9529 14.0771 11.7326 13.8678 12.4639C13.6585 13.1952 13.2165 13.8384 12.6088 14.2961C12.0011 14.7537 11.2609 15.0008 10.5002 15H5.00018C4.73497 15 4.48061 14.8946 4.29308 14.7071C4.10554 14.5196 4.00018 14.2652 4.00018 14V4C4.00018 3.73478 4.10554 3.48043 4.29308 3.29289C4.48061 3.10536 4.73497 3 5.00018 3ZM6.00018 10V13H10.5002C10.898 13 11.2795 12.842 11.5608 12.5607C11.8421 12.2794 12.0002 11.8978 12.0002 11.5C12.0002 11.1022 11.8421 10.7206 11.5608 10.4393C11.2795 10.158 10.898 10 10.5002 10H6.00018ZM9.50018 8C9.89801 8 10.2795 7.84196 10.5608 7.56066C10.8421 7.27936 11.0002 6.89782 11.0002 6.5C11.0002 6.10217 10.8421 5.72064 10.5608 5.43934C10.2795 5.15803 9.89801 5 9.50018 5H6.00018V8H9.50018Z" fill="#444444" />
          </svg>

        </button>
        <button
          onClick={() => formatText('italic')}
          className={`toolbar-button ${activeFormats.italic ? 'active' : ''}`}
          title="Italic"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M10.75 6C10.5511 6 10.3603 6.07902 10.2197 6.21967C10.079 6.36032 10 6.55109 10 6.75C10 6.94891 10.079 7.13968 10.2197 7.28033C10.3603 7.42098 10.5511 7.5 10.75 7.5H12.067L9.367 16.5H7.75C7.55109 16.5 7.36032 16.579 7.21967 16.7197C7.07902 16.8603 7 17.0511 7 17.25C7 17.4489 7.07902 17.6397 7.21967 17.7803C7.36032 17.921 7.55109 18 7.75 18H12.25C12.4489 18 12.6397 17.921 12.7803 17.7803C12.921 17.6397 13 17.4489 13 17.25C13 17.0511 12.921 16.8603 12.7803 16.7197C12.6397 16.579 12.4489 16.5 12.25 16.5H10.933L13.633 7.5H15.25C15.4489 7.5 15.6397 7.42098 15.7803 7.28033C15.921 7.13968 16 6.94891 16 6.75C16 6.55109 15.921 6.36032 15.7803 6.21967C15.6397 6.07902 15.4489 6 15.25 6H10.75Z" fill="#444444" />
          </svg>

        </button>
      </div>
      <div className="toolbar-group">
        <button
          className="toolbar-button"
          title="Align Left"
          onClick={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, 'left')}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M19 6.78571C19 6.35178 18.6483 6 18.2143 6H5.64289C5.20895 6 4.85717 6.35178 4.85717 6.78571C4.85717 7.21965 5.20895 7.57143 5.64289 7.57143H18.2143C18.6483 7.57143 19 7.21965 19 6.78571ZM14.2857 9.92857C14.2857 9.49463 13.934 9.14286 13.5 9.14286H5.64289C5.20895 9.14286 4.85717 9.49463 4.85717 9.92857C4.85717 10.3625 5.20895 10.7143 5.64289 10.7143H13.5C13.934 10.7143 14.2857 10.3625 14.2857 9.92857ZM19 13.0714C19 12.6375 18.6483 12.2857 18.2143 12.2857H5.64289C5.20895 12.2857 4.85717 12.6375 4.85717 13.0714C4.85717 13.5054 5.20895 13.8571 5.64289 13.8571H18.2143C18.6483 13.8571 19 13.5054 19 13.0714ZM14.2857 16.2143C14.2857 15.7803 13.934 15.4286 13.5 15.4286H5.64289C5.20895 15.4286 4.85717 15.7803 4.85717 16.2143C4.85717 16.6482 5.20895 17 5.64289 17H13.5C13.934 17 14.2857 16.6482 14.2857 16.2143Z" fill="#444444" />
          </svg>

        </button>
        <button
          className="toolbar-button"
          title="Align Center"
          onClick={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, 'center')}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M6 6.78571C6 6.35178 6.35178 6 6.78571 6H17.7857C18.2197 6 18.5714 6.35178 18.5714 6.78571C18.5714 7.21965 18.2197 7.57143 17.7857 7.57143H6.78571C6.35178 7.57143 6 7.21965 6 6.78571ZM7.57143 9.92857C7.57143 9.49463 7.9232 9.14286 8.35714 9.14286H16.2143C16.6482 9.14286 17 9.49463 17 9.92857C17 10.3625 16.6482 10.7143 16.2143 10.7143H8.35714C7.9232 10.7143 7.57143 10.3625 7.57143 9.92857ZM6 13.0714C6 12.6375 6.35178 12.2857 6.78571 12.2857H17.7857C18.2197 12.2857 18.5714 12.6375 18.5714 13.0714C18.5714 13.5054 18.2197 13.8571 17.7857 13.8571H6.78571C6.35178 13.8571 6 13.5054 6 13.0714ZM9.14286 16.2143C9.14286 15.7803 9.49463 15.4286 9.92857 15.4286H14.6429C15.0768 15.4286 15.4286 15.7803 15.4286 16.2143C15.4286 16.6482 15.0768 17 14.6429 17H9.92857C9.49463 17 9.14286 16.6482 9.14286 16.2143Z" fill="#444444" />
          </svg>

        </button>
        <button
          className="toolbar-button"
          title="Align Right"
          onClick={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, 'right')}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M4.99997 6.78571C4.99997 6.35178 5.35175 6 5.78568 6H18.3571C18.7911 6 19.1428 6.35178 19.1428 6.78571C19.1428 7.21965 18.7911 7.57143 18.3571 7.57143H5.78568C5.35175 7.57143 4.99997 7.21965 4.99997 6.78571ZM9.71426 9.92857C9.71426 9.49463 10.066 9.14286 10.5 9.14286H18.3571C18.7911 9.14286 19.1428 9.49463 19.1428 9.92857C19.1428 10.3625 18.7911 10.7143 18.3571 10.7143H10.5C10.066 10.7143 9.71426 10.3625 9.71426 9.92857ZM4.99997 13.0714C4.99997 12.6375 5.35175 12.2857 5.78568 12.2857H18.3571C18.7911 12.2857 19.1428 12.6375 19.1428 13.0714C19.1428 13.5054 18.7911 13.8571 18.3571 13.8571H5.78568C5.35175 13.8571 4.99997 13.5054 4.99997 13.0714ZM9.71426 16.2143C9.71426 15.7803 10.066 15.4286 10.5 15.4286H18.3571C18.7911 15.4286 19.1428 15.7803 19.1428 16.2143C19.1428 16.6482 18.7911 17 18.3571 17H10.5C10.066 17 9.71426 16.6482 9.71426 16.2143Z" fill="#444444" />
          </svg>

        </button>
      </div>
      <div className="toolbar-group">
        <button
          className="toolbar-button"
          title="Insert Standard Link"
          onClick={handleStandardLinkClick}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M8 16C6.89333 16 5.95013 15.6099 5.1704 14.8296C4.39067 14.0493 4.00053 13.1061 4 12C3.99947 10.8939 4.3896 9.95067 5.1704 9.1704C5.9512 8.39013 6.8944 8 8 8H10.4C10.6267 8 10.8168 8.0768 10.9704 8.2304C11.124 8.384 11.2005 8.57387 11.2 8.8C11.1995 9.02613 11.1227 9.21627 10.9696 9.3704C10.8165 9.52453 10.6267 9.60107 10.4 9.6H8C7.33333 9.6 6.76667 9.83333 6.3 10.3C5.83333 10.7667 5.6 11.3333 5.6 12C5.6 12.6667 5.83333 13.2333 6.3 13.7C6.76667 14.1667 7.33333 14.4 8 14.4H10.4C10.6267 14.4 10.8168 14.4768 10.9704 14.6304C11.124 14.784 11.2005 14.9739 11.2 15.2C11.1995 15.4261 11.1227 15.6163 10.9696 15.7704C10.8165 15.9245 10.6267 16.0011 10.4 16H8ZM9.6 12.8C9.37333 12.8 9.18347 12.7232 9.0304 12.5696C8.87733 12.416 8.80053 12.2261 8.8 12C8.79947 11.7739 8.87627 11.584 9.0304 11.4304C9.18453 11.2768 9.3744 11.2 9.6 11.2H14.4C14.6267 11.2 14.8168 11.2768 14.9704 11.4304C15.124 11.584 15.2005 11.7739 15.2 12C15.1995 12.2261 15.1227 12.4163 14.9696 12.5704C14.8165 12.7245 14.6267 12.8011 14.4 12.8H9.6ZM13.6 16C13.3733 16 13.1835 15.9232 13.0304 15.7696C12.8773 15.616 12.8005 15.4261 12.8 15.2C12.7995 14.9739 12.8763 14.784 13.0304 14.6304C13.1845 14.4768 13.3744 14.4 13.6 14.4H16C16.6667 14.4 17.2333 14.1667 17.7 13.7C18.1667 13.2333 18.4 12.6667 18.4 12C18.4 11.3333 18.1667 10.7667 17.7 10.3C17.2333 9.83333 16.6667 9.6 16 9.6H13.6C13.3733 9.6 13.1835 9.5232 13.0304 9.3696C12.8773 9.216 12.8005 9.02613 12.8 8.8C12.7995 8.57387 12.8763 8.384 13.0304 8.2304C13.1845 8.0768 13.3744 8 13.6 8H16C17.1067 8 18.0501 8.39013 18.8304 9.1704C19.6107 9.95067 20.0005 10.8939 20 12C19.9995 13.1061 19.6093 14.0496 18.8296 14.8304C18.0499 15.6112 17.1067 16.0011 16 16H13.6Z" fill="#444444" />
          </svg>

        </button>
        <StandardLinkModal
          open={showStandardLinkModal}
          initialUrl={editLinkData.url || ''}
          initialAnchor={editLinkData.anchor || ''}
          onClose={() => setShowStandardLinkModal(false)}
          onSubmit={handleInsertLink}
          onConvertToPreview={handleConvertToPreview}
          position={modalPosition}
        />
        <button
          className="toolbar-button"
          title="Insert Preview Link"
          onClick={handlePreviewLinkClick}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M14.3906 14.5566L14.3955 14.5498H14.4375C14.8561 14.5506 15.2583 14.3883 15.5596 14.0977C15.8608 13.8071 16.0373 13.4114 16.0518 12.9932C16.0661 12.5748 15.9174 12.167 15.6367 11.8564C15.3566 11.5466 14.9674 11.3566 14.5508 11.3281V11.3291L14.4355 11.3252V11.3242C14.2748 11.3237 14.1205 11.263 14.0029 11.1533C13.8849 11.0431 13.8128 10.8916 13.8018 10.7305C13.7909 10.5695 13.8415 10.4103 13.9434 10.2852C14.0453 10.16 14.1907 10.0777 14.3506 10.0557H14.3555L14.4326 10.0498H14.4375C15.2033 10.0498 15.938 10.354 16.4795 10.8955C17.021 11.437 17.3252 12.1717 17.3252 12.9375L17.3115 13.2129C17.2505 13.8512 16.9787 14.4545 16.5342 14.9238C16.0261 15.4602 15.3315 15.7813 14.5938 15.8213H14.5918L14.5146 15.8232V15.8281L14.4404 15.8291C14.2785 15.8304 14.1219 15.7699 14.0029 15.6602C13.8839 15.5503 13.8115 15.3988 13.7998 15.2373C13.7881 15.0757 13.8384 14.9159 13.9404 14.79C14.0424 14.6643 14.1882 14.5816 14.3486 14.5596L14.3535 14.5586L14.3906 14.5566ZM11.8125 10.0498C11.9816 10.0498 12.1441 10.1168 12.2637 10.2363C12.3832 10.3559 12.4502 10.5184 12.4502 10.6875C12.4502 10.8415 12.3942 10.9904 12.293 11.1064C12.1918 11.2225 12.052 11.2984 11.8994 11.3193H11.8945L11.8174 11.3252H11.8125C11.3939 11.3244 10.9917 11.4867 10.6904 11.7773C10.3892 12.0679 10.2127 12.4636 10.1982 12.8818C10.1839 13.3002 10.3326 13.708 10.6133 14.0186C10.8931 14.3282 11.282 14.5171 11.6982 14.5459H11.6992L11.8145 14.5498H11.8135C11.9745 14.5501 12.1293 14.6118 12.2471 14.7217C12.3651 14.8319 12.4372 14.9834 12.4482 15.1445C12.4591 15.3055 12.4085 15.4647 12.3066 15.5898C12.2047 15.715 12.0593 15.7973 11.8994 15.8193H11.8945L11.8174 15.8252H11.8125C11.0592 15.8265 10.3351 15.5329 9.79492 15.0078C9.25486 14.4828 8.94102 13.7676 8.9209 13.0146C8.9008 12.2617 9.17617 11.5307 9.6875 10.9775C10.1988 10.4245 10.906 10.0927 11.6582 10.0537H11.6602L11.8105 10.0498H11.8125ZM14.8125 2.9248C15.2799 2.9248 15.7281 3.11087 16.0586 3.44141C16.3891 3.77194 16.5752 4.22006 16.5752 4.6875V4.68848L16.501 9.30957L16.499 9.45215L16.3828 9.36914C16.0496 9.13148 15.6763 8.95469 15.2812 8.84766L15.2256 8.83301L15.2266 8.77441L15.2998 4.6875C15.2998 4.55821 15.2487 4.4342 15.1572 4.34277C15.0658 4.25135 14.9418 4.2002 14.8125 4.2002H3.1875C3.05821 4.2002 2.9342 4.25135 2.84277 4.34277C2.75135 4.4342 2.7002 4.55821 2.7002 4.6875V13.3125C2.7002 13.5816 2.91842 13.7998 3.1875 13.7998H8.02441L8.04004 13.8555C8.14945 14.2555 8.32809 14.6282 8.56152 14.957L8.64551 15.0752H3.1875C2.95605 15.0752 2.72653 15.029 2.5127 14.9404C2.29903 14.8519 2.10496 14.7221 1.94141 14.5586C1.77785 14.395 1.64814 14.201 1.55957 13.9873C1.471 13.7735 1.4248 13.544 1.4248 13.3125V4.6875C1.4248 4.22006 1.61087 3.77194 1.94141 3.44141C2.27194 3.11087 2.72006 2.9248 3.1875 2.9248H14.8125ZM14.4375 12.2998C14.6066 12.2998 14.7691 12.3668 14.8887 12.4863C15.0082 12.6059 15.0752 12.7684 15.0752 12.9375C15.0752 13.0915 15.0192 13.2404 14.918 13.3564C14.8168 13.4725 14.677 13.5484 14.5244 13.5693H14.5195L14.4424 13.5752H11.8125C11.6511 13.5751 11.4959 13.5134 11.3779 13.4033C11.2599 13.2931 11.1878 13.1416 11.1768 12.9805C11.1659 12.8195 11.2165 12.6603 11.3184 12.5352C11.4203 12.41 11.5657 12.3277 11.7256 12.3057H11.7305L11.8076 12.2998H14.4375Z" fill="#444444" stroke="#444444" stroke-width="0.15" />
          </svg>

        </button>
        <PreviewLinkModal
          open={showPreviewLinkModal}
          initialUrl={editLinkData.url || ''}
          initialPreviewTypes={editLinkData.previewTypes}
          onClose={() => setShowPreviewLinkModal(false)}
          onSubmit={handleInsertPreviewLink}
          onConvertToStandard={handleConvertToStandard}
          position={modalPosition}
        />
        <button
          className="toolbar-button"
          title="Insert Table"
          onClick={insertTable}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M7.10386 6.66304C6.9956 6.66304 6.89177 6.70522 6.81521 6.78031C6.73866 6.85539 6.69565 6.95722 6.69565 7.06341V9.31159H9.39614V6.66304H7.10386ZM7.10386 5C6.54589 5 6.01076 5.21739 5.61621 5.60436C5.22166 5.99132 5 6.51616 5 7.06341V15.6866C5 16.2338 5.22166 16.7587 5.61621 17.1456C6.01076 17.5326 6.54588 17.75 7.10386 17.75H15.8961C16.4541 17.75 16.9892 17.5326 17.3838 17.1456C17.7783 16.7587 18 16.2338 18 15.6866V7.06341C18 6.51616 17.7783 5.99132 17.3838 5.60436C16.9892 5.21739 16.4541 5 15.8961 5H7.10386ZM11.0918 6.66304V9.31159H16.3043V7.06341C16.3043 6.95722 16.2613 6.85539 16.1848 6.78031C16.1082 6.70522 16.0044 6.66304 15.8961 6.66304H11.0918ZM16.3043 10.9746H11.0918V16.087H15.8961C16.0044 16.087 16.1082 16.0448 16.1848 15.9697C16.2613 15.8946 16.3043 15.7928 16.3043 15.6866V10.9746ZM9.39614 16.087V10.9746H6.69565V15.6866C6.69565 15.7928 6.73866 15.8946 6.81521 15.9697C6.89177 16.0448 6.9956 16.087 7.10386 16.087H9.39614Z" fill="#444444" />
          </svg>

        </button>
      </div>
      <div className="toolbar-group">
        <button className={`toolbar-button ${markdownMode ? 'active' : ''}`} onClick={toggleMarkdown} title="Markdown">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M19.8 5H4.2C3.88174 5 3.57652 5.12643 3.35147 5.35147C3.12643 5.57652 3 5.88174 3 6.2V17.8C3 18.1183 3.12643 18.4235 3.35147 18.6485C3.57652 18.8736 3.88174 19 4.2 19H19.8C20.1183 19 20.4235 18.8736 20.6485 18.6485C20.8736 18.4235 21 18.1183 21 17.8V6.2C21 5.88174 20.8736 5.57652 20.6485 5.35147C20.4235 5.12643 20.1183 5 19.8 5ZM12 13.8C12 13.9591 11.9368 14.1117 11.8243 14.2243C11.7117 14.3368 11.5591 14.4 11.4 14.4C11.2409 14.4 11.0883 14.3368 10.9757 14.2243C10.8632 14.1117 10.8 13.9591 10.8 13.8V11.6483L9.4245 13.0245C9.36878 13.0803 9.3026 13.1245 9.22976 13.1547C9.15693 13.1849 9.07885 13.2005 9 13.2005C8.92115 13.2005 8.84307 13.1849 8.77024 13.1547C8.6974 13.1245 8.63122 13.0803 8.5755 13.0245L7.2 11.6483V13.8C7.2 13.9591 7.13679 14.1117 7.02426 14.2243C6.91174 14.3368 6.75913 14.4 6.6 14.4C6.44087 14.4 6.28826 14.3368 6.17574 14.2243C6.06321 14.1117 6 13.9591 6 13.8V10.2C5.99991 10.0813 6.03505 9.96517 6.10097 9.86641C6.16689 9.76765 6.26063 9.69068 6.37033 9.64523C6.48002 9.59977 6.60073 9.58789 6.71718 9.61108C6.83364 9.63427 6.94059 9.69149 7.0245 9.7755L9 11.7518L10.9755 9.7755C11.0594 9.69149 11.1664 9.63427 11.2828 9.61108C11.3993 9.58789 11.52 9.59977 11.6297 9.64523C11.7394 9.69068 11.8331 9.76765 11.899 9.86641C11.965 9.96517 12.0001 10.0813 12 10.2V13.8ZM17.8245 12.4245L16.0245 14.2245C15.9688 14.2803 15.9026 14.3245 15.8298 14.3547C15.7569 14.3849 15.6788 14.4005 15.6 14.4005C15.5212 14.4005 15.4431 14.3849 15.3702 14.3547C15.2974 14.3245 15.2312 14.2803 15.1755 14.2245L13.3755 12.4245C13.2629 12.3119 13.1997 12.1592 13.1997 12C13.1997 11.8408 13.2629 11.6881 13.3755 11.5755C13.4881 11.4629 13.6408 11.3997 13.8 11.3997C13.9592 11.3997 14.1119 11.4629 14.2245 11.5755L15 12.3518V10.2C15 10.0409 15.0632 9.88826 15.1757 9.77574C15.2883 9.66321 15.4409 9.6 15.6 9.6C15.7591 9.6 15.9117 9.66321 16.0243 9.77574C16.1368 9.88826 16.2 10.0409 16.2 10.2V12.3518L16.9755 11.5755C17.0312 11.5198 17.0974 11.4755 17.1703 11.4454C17.2431 11.4152 17.3212 11.3997 17.4 11.3997C17.4788 11.3997 17.5569 11.4152 17.6297 11.4454C17.7026 11.4755 17.7688 11.5198 17.8245 11.5755C17.8802 11.6312 17.9245 11.6974 17.9546 11.7703C17.9848 11.8431 18.0003 11.9212 18.0003 12C18.0003 12.0788 17.9848 12.1569 17.9546 12.2297C17.9245 12.3026 17.8802 12.3688 17.8245 12.4245Z" fill="#444444" />
          </svg>
        </button>
      </div>
      {showTableModal && (
        <div className="table-modal">
          <div className="table-modal-content">
            <h4>Insert Table</h4>
            <label>
              Rows:
              <input
                type="number"
                value={rows}
                onChange={(e) => setRows(Number(e.target.value))}
                min="1"
              />
            </label>
            <label>
              Columns:
              <input
                type="number"
                value={cols}
                onChange={(e) => setCols(Number(e.target.value))}
                min="1"
              />
            </label>
            <div className="table-modal-actions">
              <button onClick={handleInsertTableConfirm}>OK</button>
              <button onClick={() => setShowTableModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ToolbarPlugin;