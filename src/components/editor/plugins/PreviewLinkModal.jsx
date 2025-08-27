import React, { useState, useEffect, useRef } from 'react';
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $insertNodes } from "lexical";
import { $createLinkPreviewNode } from "./LinkPreviewNode";
const PreviewLinkModal = ({ open, initialUrl = '', initialPreviewTypes = null, onClose, onSubmit, onConvertToStandard, position }) => {
  const [editor] = useLexicalComposerContext();
  const [url, setUrl] = useState(initialUrl);
  const [enabledTypes, setEnabledTypes] = useState({ text: true, image: false, embed: false });
  const [imageMode, setImageMode] = useState('url');
  const [imageUrl, setImageUrl] = useState('');
  const [filePreview, setFilePreview] = useState('');
  const [currentPosition, setCurrentPosition] = useState(position);
  const modalRef = useRef(null);

  useEffect(() => {
    if (open) {
      setUrl(initialUrl || '');

      // If we're editing an existing link, use its preview types, otherwise default to text only
      if (initialPreviewTypes) {
        setEnabledTypes(initialPreviewTypes);
      } else {
        setEnabledTypes({ text: true, image: false, embed: false });
      }

      setImageMode('url');
      setImageUrl(initialUrl || '');
      setFilePreview('');
      setCurrentPosition(position);
      setTimeout(() => {
        const urlInput = modalRef.current?.querySelector('input[placeholder*="https://"]');
        if (urlInput) urlInput.focus();
      }, 100);
    }
  }, [open, initialUrl, initialPreviewTypes, position]);

  useEffect(() => {
    if (open && position) {
      const adjustedPosition = { ...position };
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const modalWidth = 450;
      const modalHeight = 300;

      if (adjustedPosition.left + modalWidth > viewportWidth) {
        adjustedPosition.left = Math.max(10, viewportWidth - modalWidth - 10);
      }
      if (adjustedPosition.top + modalHeight > viewportHeight) {
        adjustedPosition.top = Math.max(10, position.top - modalHeight - 20);
      }

      adjustedPosition.left = Math.max(10, adjustedPosition.left);
      adjustedPosition.top = Math.max(10, adjustedPosition.top);

      setCurrentPosition(adjustedPosition);
    }
  }, [open, position]);

  if (!open) return null;

  const handleTypeToggle = (type) => {
    setEnabledTypes(prev => {
      if (type === 'embed') {
        // If embed is clicked, disable text and image, enable only embed
        if (prev.embed) {
          // If embed was already enabled, disable it and enable text
          return { text: true, image: false, embed: false };
        } else {
          // Enable embed, disable others
          return { text: false, image: false, embed: true };
        }
      } else {
        // For text or image
        if (prev.embed) {
          // If embed is currently enabled, disable embed and enable the clicked type
          return { ...prev, [type]: true, embed: false };
        } else {
          // Normal toggle for text/image when embed is not active
          return { ...prev, [type]: !prev[type] };
        }
      }
    });
  };

  const handleFileChange = (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) {
      setFilePreview('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setFilePreview(reader.result);
    reader.readAsDataURL(f);
  };

  const handleInsert = () => {
    const finalUrl = url.trim();
    if (finalUrl) {
      let embedSrc = finalUrl;
      let displayUrl = finalUrl;

      if (isIframeHtml(finalUrl)) {
        const extractedUrl = extractUrlFromIframe(finalUrl);
        if (extractedUrl) {
          embedSrc = extractedUrl;
          displayUrl = extractedUrl;
        }
      }

      // Determine the active preview types
      const activeTypes = Object.keys(enabledTypes).filter(type => enabledTypes[type]);

      // For now, we'll use the first active type for the preview node creation
      const primaryType = activeTypes[0] || 'text';

      let src = embedSrc;
      if (primaryType === 'image' || enabledTypes.image) {
        src = imageMode === 'upload' ? filePreview : imageUrl || embedSrc;
      }

      // editor.update(() => {
      //   const previewNode = $createLinkPreviewNode(displayUrl, src, primaryType, enabledTypes);
      //   $insertNodes([previewNode]);
      // });

      onSubmit?.({
        url: finalUrl,
        previewTypes: enabledTypes,
        imageMode,
        imageUrl,
        filePreview
      });
    }
    onClose();
  };

  const extractUrlFromIframe = (iframeHtml) => {
    const match = iframeHtml.match(/src\s*=\s*["']([^"']+)["']/i);
    return match ? match[1] : null;
  };

  const isIframeHtml = (input) => input.trim().toLowerCase().startsWith('<iframe');

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && url.trim()) {
      e.preventDefault();
      handleInsert();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const PreviewArea = () => {
    const activeTypes = Object.keys(enabledTypes).filter(type => enabledTypes[type]);

    if (activeTypes.length === 0) {
      return <div className="link-preview-empty" style={{ color: '#666' }}>Select a preview type</div>;
    }

    return (
      <div className="preview-container">
        {enabledTypes.text && (
          <div className="link-preview-text" style={{ backgroundColor: '#f5f5f5ff', borderRadius: '4px', fontSize: '14px', color: '#666', wordBreak: 'break-all', marginBottom: enabledTypes.image ? '8px' : '0' }}>
            <strong>Text Preview:</strong><br />
            {url || 'Enter URL above'}
          </div>
        )}

        {enabledTypes.image && (
          <div className="link-preview-image" style={{ marginBottom: enabledTypes.text ? '8px' : '0' }}>
            <strong style={{ fontSize: '12px', color: '#666' }}>Image Preview:</strong>
            <div style={{ marginTop: '4px' }}>
              {(() => {
                const src = imageMode === 'upload' ? filePreview : (imageUrl || url);
                if (!src) return <div style={{ padding: '10px', color: '#666', fontSize: '12px' }}>Enter URL or upload a file to preview</div>;
                return (
                  <img
                    src={src}
                    alt="preview"
                    style={{ maxWidth: '100%', maxHeight: '120px', objectFit: 'contain', borderRadius: '4px' }}
                    onError={(e) => { e.currentTarget.style.opacity = 0.4; e.currentTarget.style.filter = 'grayscale(100%)'; }}
                  />
                );
              })()}
            </div>
          </div>
        )}

        {enabledTypes.embed && (
          <div className="link-preview-embed">
            <strong style={{ fontSize: '12px', color: '#666' }}>Embed Preview:</strong>
            <div style={{ marginTop: '4px' }}>
              {(() => {
                if (!url) return <div style={{ padding: '10px', color: '#666', fontSize: '12px' }}>Enter a URL or paste iframe HTML to preview</div>;
                let embedSrc = url;
                if (isIframeHtml(url)) {
                  const extractedUrl = extractUrlFromIframe(url);
                  if (extractedUrl) embedSrc = extractedUrl;
                  else return <div style={{ padding: '10px', color: '#666', fontSize: '12px' }}>Could not extract URL from iframe</div>;
                }
                return (
                  <iframe
                    src={embedSrc}
                    title="embed-preview"
                    width="100%"
                    height="120"
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{ borderRadius: '4px' }}
                  />
                );
              })()}
            </div>
          </div>
        )}
      </div>
    );
  };

  const handleConvertToStandard = () => {
    onConvertToStandard?.(url, url);
    onClose();
  };

  const modalStyle = {
    position: 'absolute',
    top: `${currentPosition.top}px`,
    left: `${currentPosition.left}px`,
    zIndex: 1001,
    maxWidth: '450px',
    minWidth: '380px',
    maxHeight: '70vh',
    overflowY: 'auto',
    background: '#fff',
    borderRadius: '8px',
    // boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
    // transform: 'translateZ(0)',
    // willChange: 'transform',
  };

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 }}>
      <div
        ref={modalRef}
        className="modal"
        style={modalStyle}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="modal-header" style={{ padding: '8px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h4 style={{ margin: 0, fontSize: '16px', color: '#333' }}>Preview Link</h4>
          <button className="modal-close" onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer' }}><svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M11.1945 10.0001L15.7272 14.5328V15.7274H14.5327L9.99997 11.1946L5.46725 15.7274H4.27271V14.5328L8.80543 10.0001L4.27271 5.46737V4.27283H5.46725L9.99997 8.80555L14.5327 4.27283H15.7272V5.46737L11.1945 10.0001Z" fill="#444444" />
          </svg>
          </button>
        </div>
        <div className="modal-body" style={{ padding: '16px' }}>
          <div className="input-group" style={{ marginBottom: '12px' }}>
            <div className="input-icon" style={{ display: 'flex', alignItems: 'center', padding: '0 8px' }}>
              <svg width="20" height="21" viewBox="0 0 20 21" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M3.77002 5.70833C3.77002 5.54257 3.83587 5.3836 3.95308 5.26639C4.07029 5.14918 4.22926 5.08333 4.39502 5.08333H15.6084C15.7741 5.08333 15.9331 5.14918 16.0503 5.26639C16.1675 5.3836 16.2334 5.54257 16.2334 5.70833V8.625C16.2334 8.79076 16.1675 8.94973 16.0503 9.06694C15.9331 9.18415 15.7741 9.25 15.6084 9.25H4.39502C4.22926 9.25 4.07029 9.18415 3.95308 9.06694C3.83587 8.94973 3.77002 8.79076 3.77002 8.625V5.70833ZM5.02002 6.33333V8H14.9834V6.33333H5.02002ZM11.8584 10.4825C11.6926 10.4825 11.5336 10.5483 11.4164 10.6656C11.2992 10.7828 11.2334 10.9417 11.2334 11.1075V14.8575C11.2334 15.2025 11.5125 15.4825 11.8584 15.4825H15.6084C15.7741 15.4825 15.9331 15.4167 16.0503 15.2994C16.1675 15.1822 16.2334 15.0233 16.2334 14.8575V11.1075C16.2334 10.9417 16.1675 10.7828 16.0503 10.6656C15.9331 10.5483 15.7741 10.4825 15.6084 10.4825H11.8584ZM12.4834 14.2325V11.7325H14.9834V14.2325H12.4834ZM3.77002 11.5417C3.77002 11.3759 3.83587 11.2169 3.95308 11.0997C4.07029 10.9825 4.22926 10.9167 4.39502 10.9167H9.37502C9.54078 10.9167 9.69975 10.9825 9.81696 11.0997C9.93417 11.2169 10 11.3759 10 11.5417C10 11.7074 9.93417 11.8664 9.81696 11.9836C9.69975 12.1008 9.54078 12.1667 9.37502 12.1667H4.39502C4.22926 12.1667 4.07029 12.1008 3.95308 11.9836C3.83587 11.8664 3.77002 11.7074 3.77002 11.5417ZM4.39502 13.8333C4.22926 13.8333 4.07029 13.8992 3.95308 14.0164C3.83587 14.1336 3.77002 14.2926 3.77002 14.4583C3.77002 14.6241 3.83587 14.7831 3.95308 14.9003C4.07029 15.0175 4.22926 15.0833 4.39502 15.0833H9.37502C9.54078 15.0833 9.69975 15.0175 9.81696 14.9003C9.93417 14.7831 10 14.6241 10 14.4583C10 14.2926 9.93417 14.1336 9.81696 14.0164C9.69975 13.8992 9.54078 13.8333 9.37502 13.8333H4.39502ZM1.66669 5.29167C1.66669 4.68388 1.90813 4.10098 2.3379 3.67121C2.76767 3.24144 3.35057 3 3.95835 3H16.0417C16.6495 3 17.2324 3.24144 17.6621 3.67121C18.0919 4.10098 18.3334 4.68388 18.3334 5.29167V15.7083C18.3334 16.3161 18.0919 16.899 17.6621 17.3288C17.2324 17.7586 16.6495 18 16.0417 18H3.95835C3.35057 18 2.76767 17.7586 2.3379 17.3288C1.90813 16.899 1.66669 16.3161 1.66669 15.7083V5.29167ZM3.95835 4.25C3.38335 4.25 2.91669 4.71667 2.91669 5.29167V15.7083C2.91669 16.2833 3.38335 16.75 3.95835 16.75H16.0417C16.6167 16.75 17.0834 16.2833 17.0834 15.7083V5.29167C17.0834 4.71667 16.6167 4.25 16.0417 4.25H3.95835Z" fill="#3C0061" />
              </svg>

            </div>
            <input
              className="modal-input with-icon"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={enabledTypes.embed ? 'https:// or paste iframe HTML' : 'https://'}
              autoFocus
              style={{ width: '100%', padding: '8px 12px', backgroundColor: '#cdcbd3ff', border: 'none', borderRadius: '4px', fontSize: '14px' }}
              onKeyDown={handleKeyDown}
            />
          </div>

          <div className="preview-type-icons" style={{ display: 'flex', gap: '10px', marginBottom: '15px', justifyContent: 'space-between' }}>
            {['text', 'image', 'embed'].map(type => {
              const isEnabled = enabledTypes[type];
              const isDisabled = (type !== 'embed' && enabledTypes.embed) || (type === 'embed' && (enabledTypes.text || enabledTypes.image));

              return (
                <button
                  key={type}
                  className={`toggle-icon ${isEnabled ? 'active' : ''} ${isDisabled ? 'disabled' : ''}`}
                  onClick={() => !isDisabled && handleTypeToggle(type)}
                  disabled={isDisabled}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    background: isEnabled ? '#007bff' : (isDisabled ? '#f8f9fa' : '#fff'),
                    color: isEnabled ? '#fff' : (isDisabled ? '#6c757d' : '#333'),
                    cursor: isDisabled ? 'not-allowed' : 'pointer',
                    fontSize: '12px',
                    opacity: isDisabled ? 0.6 : 1
                  }}
                >
                  <span className="label">{type.charAt(0).toUpperCase() + type.slice(1)}</span>
                  {isEnabled ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M8 5H16C17.8565 5 19.637 5.7375 20.9497 7.05025C22.2625 8.36301 23 10.1435 23 12C23 13.8565 22.2625 15.637 20.9497 16.9497C19.637 18.2625 17.8565 19 16 19H8C6.14348 19 4.36301 18.2625 3.05025 16.9497C1.7375 15.637 1 13.8565 1 12C1 10.1435 1.7375 8.36301 3.05025 7.05025C4.36301 5.7375 6.14348 5 8 5ZM16 15C16.7956 15 17.5587 14.6839 18.1213 14.1213C18.6839 13.5587 19 12.7956 19 12C19 11.2044 18.6839 10.4413 18.1213 9.87868C17.5587 9.31607 16.7956 9 16 9C15.2044 9 14.4413 9.31607 13.8787 9.87868C13.3161 10.4413 13 11.2044 13 12C13 12.7956 13.3161 13.5587 13.8787 14.1213C14.4413 14.6839 15.2044 15 16 15Z" fill="#444444" />
                  </svg>
                    :
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M8 7C6.67392 7 5.40215 7.52678 4.46447 8.46447C3.52678 9.40215 3 10.6739 3 12C3 13.3261 3.52678 14.5979 4.46447 15.5355C5.40215 16.4732 6.67392 17 8 17H16C17.3261 17 18.5979 16.4732 19.5355 15.5355C20.4732 14.5979 21 13.3261 21 12C21 10.6739 20.4732 9.40215 19.5355 8.46447C18.5979 7.52678 17.3261 7 16 7H8ZM8 5H16C17.8565 5 19.637 5.7375 20.9497 7.05025C22.2625 8.36301 23 10.1435 23 12C23 13.8565 22.2625 15.637 20.9497 16.9497C19.637 18.2625 17.8565 19 16 19H8C6.14348 19 4.36301 18.2625 3.05025 16.9497C1.7375 15.637 1 13.8565 1 12C1 10.1435 1.7375 8.36301 3.05025 7.05025C4.36301 5.7375 6.14348 5 8 5ZM8 15C7.20435 15 6.44129 14.6839 5.87868 14.1213C5.31607 13.5587 5 12.7956 5 12C5 11.2044 5.31607 10.4413 5.87868 9.87868C6.44129 9.31607 7.20435 9 8 9C8.79565 9 9.55871 9.31607 10.1213 9.87868C10.6839 10.4413 11 11.2044 11 12C11 12.7956 10.6839 13.5587 10.1213 14.1213C9.55871 14.6839 8.79565 15 8 15Z" fill="#444444" />
                    </svg>
                  }
                </button>
              );
            })}
          </div>

          {enabledTypes.image && (
            <>
              <div className="image-mode-selector" style={{ display: 'flex', gap: '5px', marginBottom: '10px' }}>
                <button
                  className={`toggle-btn ${imageMode === 'url' ? 'active' : ''}`}
                  onClick={() => setImageMode('url')}
                  style={{
                    padding: '6px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    background: imageMode === 'url' ? '#007bff' : '#fff',
                    color: imageMode === 'url' ? '#fff' : '#333',
                    cursor: 'pointer',
                    fontSize: '12px'
                  }}
                >
                  Use URL
                </button>
                <button
                  className={`toggle-btn ${imageMode === 'upload' ? 'active' : ''}`}
                  onClick={() => setImageMode('upload')}
                  style={{
                    padding: '6px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    background: imageMode === 'upload' ? '#007bff' : '#fff',
                    color: imageMode === 'upload' ? '#fff' : '#333',
                    cursor: 'pointer',
                    fontSize: '12px'
                  }}
                >
                  Upload
                </button>
              </div>
              {imageMode === 'url' ? (
                <div className="input-group" style={{ marginBottom: '12px' }}>
                  <input
                    className="modal-input"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Image URL"
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: '4px', fontSize: '14px' }}
                    onKeyDown={handleKeyDown}
                  />
                </div>
              ) : (
                <div className="input-group" style={{ marginBottom: '12px' }}>
                  <input
                    className="modal-input"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: '4px', fontSize: '14px' }}
                  />
                </div>
              )}
            </>
          )}

          {/* <div>
            <PreviewArea />
          </div> */}
        </div>

        <div className="modal-actions" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button className="btn secondary" onClick={handleConvertToStandard} style={{ background: 'rgba(231, 231, 231, 1)', border: 'none', borderRadius: '4px', cursor: 'pointer', color: '#333' }}>
            <svg width="197" height="26" viewBox="0 0 197 26" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="197" height="26" rx="4" fill="#E7E7E7" />
              <path d="M17.334 18.168C14.688 18.168 12.56 16.026 12.56 13.296C12.56 10.594 14.688 8.452 17.334 8.452C18.944 8.452 20.414 9.278 21.128 10.65L19.966 11.322C19.42 10.384 18.482 9.81 17.278 9.81C15.458 9.81 14.03 11.322 14.03 13.296C14.03 15.298 15.444 16.824 17.278 16.824C18.482 16.824 19.434 16.25 19.966 15.312L21.128 15.984C20.414 17.356 18.944 18.168 17.334 18.168ZM25.6753 18.168C23.6033 18.168 22.0073 16.544 22.0073 14.556C22.0073 12.582 23.6173 10.972 25.6753 10.972C27.7473 10.972 29.3153 12.596 29.3153 14.556C29.3153 16.544 27.7333 18.168 25.6753 18.168ZM25.6753 16.852C26.9493 16.852 27.9293 15.816 27.9293 14.57C27.9293 13.31 26.9493 12.274 25.6753 12.274C24.3873 12.274 23.3933 13.31 23.3933 14.57C23.3933 15.816 24.3873 16.852 25.6753 16.852ZM34.2651 12.302C32.9211 12.302 32.2491 13.408 32.2491 14.682V18H30.8631V14.542C30.8631 12.54 32.0531 10.972 34.2651 10.972C36.5051 10.972 37.7231 12.54 37.7231 14.528V18H36.3371V14.696C36.3371 13.408 35.6371 12.302 34.2651 12.302ZM40.9301 17.104L38.7181 11.14H40.2021L42.2181 16.726C42.2321 16.796 42.2881 16.866 42.3721 16.866C42.4701 16.866 42.5261 16.796 42.5401 16.726L44.5561 11.14H46.0261L43.8001 17.104C43.5341 17.818 43.0441 18.182 42.3721 18.182C41.7281 18.182 41.1961 17.818 40.9301 17.104ZM50.2703 18.154C48.1843 18.154 46.6303 16.642 46.6303 14.528C46.6303 12.554 48.0443 10.944 50.1023 10.944C52.1743 10.944 53.4623 12.442 53.4623 14.36V14.92H47.9743C48.1283 16.096 49.0243 16.922 50.2563 16.922C51.0963 16.922 51.8523 16.558 52.2583 15.802L53.3223 16.348C52.7203 17.524 51.6143 18.154 50.2703 18.154ZM48.0303 14.024H52.0763C52.0203 12.932 51.2223 12.19 50.0883 12.19C48.9263 12.19 48.1703 13.002 48.0303 14.024ZM56.503 18H55.117V13.912C55.117 12.246 56.069 11 57.861 11C58.295 11 58.743 11.084 59.093 11.252V12.624C58.757 12.428 58.365 12.33 57.987 12.33C57.063 12.33 56.503 12.96 56.503 13.968V18ZM63.6531 18.182C61.9451 18.182 61.0351 17.104 61.0351 15.536V12.344H59.6771V11.14H61.0351V9.362H62.4211V11.14H65.0531V12.344H62.4211V15.494C62.4211 16.39 62.9531 16.922 63.7791 16.922C64.2271 16.922 64.7171 16.754 65.0531 16.516V17.79C64.7031 18.028 64.1571 18.182 63.6531 18.182ZM73.948 18.182C72.24 18.182 71.33 17.104 71.33 15.536V12.344H69.972V11.14H71.33V9.362H72.716V11.14H75.348V12.344H72.716V15.494C72.716 16.39 73.248 16.922 74.074 16.922C74.522 16.922 75.012 16.754 75.348 16.516V17.79C74.998 18.028 74.452 18.182 73.948 18.182ZM80.226 18.168C78.154 18.168 76.558 16.544 76.558 14.556C76.558 12.582 78.168 10.972 80.226 10.972C82.298 10.972 83.866 12.596 83.866 14.556C83.866 16.544 82.284 18.168 80.226 18.168ZM80.226 16.852C81.5 16.852 82.48 15.816 82.48 14.57C82.48 13.31 81.5 12.274 80.226 12.274C78.938 12.274 77.944 13.31 77.944 14.57C77.944 15.816 78.938 16.852 80.226 16.852ZM92.6261 18.154C91.0441 18.154 89.7141 17.44 89.1541 16.152L90.3581 15.564C90.7221 16.376 91.5201 16.81 92.6261 16.81C93.7181 16.81 94.5581 16.292 94.5581 15.368C94.5581 14.332 93.6061 14.15 92.5001 13.94C91.0861 13.66 89.3361 13.198 89.3361 11.21C89.3361 9.656 90.7501 8.48 92.5281 8.48C93.9561 8.48 95.2301 9.152 95.7901 10.44L94.6001 11.056C94.2221 10.286 93.5081 9.81 92.4721 9.81C91.5201 9.81 90.7501 10.37 90.7501 11.168C90.7501 12.176 91.7441 12.4 92.8781 12.624C94.2781 12.904 95.9861 13.366 95.9861 15.354C95.9861 17.006 94.5161 18.154 92.6261 18.154ZM100.718 18.182C99.0096 18.182 98.0996 17.104 98.0996 15.536V12.344H96.7416V11.14H98.0996V9.362H99.4856V11.14H102.118V12.344H99.4856V15.494C99.4856 16.39 100.018 16.922 100.844 16.922C101.292 16.922 101.782 16.754 102.118 16.516V17.79C101.768 18.028 101.222 18.182 100.718 18.182ZM106.772 18.168C104.784 18.168 103.328 16.544 103.328 14.556C103.328 12.596 104.896 10.972 106.982 10.972C109.054 10.972 110.636 12.512 110.636 14.556V18H109.32V16.796C108.802 17.636 107.892 18.168 106.772 18.168ZM106.982 16.852C108.27 16.852 109.25 15.816 109.25 14.57C109.25 13.31 108.27 12.274 106.982 12.274C105.708 12.274 104.714 13.31 104.714 14.57C104.714 15.816 105.708 16.852 106.982 16.852ZM116.023 12.302C114.679 12.302 114.007 13.408 114.007 14.682V18H112.621V14.542C112.621 12.54 113.811 10.972 116.023 10.972C118.263 10.972 119.481 12.54 119.481 14.528V18H118.095V14.696C118.095 13.408 117.395 12.302 116.023 12.302ZM124.687 18.168C122.601 18.168 121.033 16.558 121.033 14.584C121.033 12.498 122.545 10.972 124.617 10.972C125.541 10.972 126.381 11.378 126.941 11.994L126.955 7.99H128.341V14.584C128.341 16.614 126.759 18.168 124.687 18.168ZM124.687 16.866C125.975 16.866 126.955 15.83 126.955 14.57C126.955 13.324 125.975 12.288 124.687 12.288C123.413 12.288 122.419 13.324 122.419 14.57C122.419 15.83 123.413 16.866 124.687 16.866ZM133.336 18.168C131.348 18.168 129.892 16.544 129.892 14.556C129.892 12.596 131.46 10.972 133.546 10.972C135.618 10.972 137.2 12.512 137.2 14.556V18H135.884V16.796C135.366 17.636 134.456 18.168 133.336 18.168ZM133.546 16.852C134.834 16.852 135.814 15.816 135.814 14.57C135.814 13.31 134.834 12.274 133.546 12.274C132.272 12.274 131.278 13.31 131.278 14.57C131.278 15.816 132.272 16.852 133.546 16.852ZM140.571 18H139.185V13.912C139.185 12.246 140.137 11 141.929 11C142.363 11 142.811 11.084 143.161 11.252V12.624C142.825 12.428 142.433 12.33 142.055 12.33C141.131 12.33 140.571 12.96 140.571 13.968V18ZM147.396 18.168C145.31 18.168 143.742 16.558 143.742 14.584C143.742 12.498 145.254 10.972 147.326 10.972C148.25 10.972 149.09 11.378 149.65 11.994L149.664 7.99H151.05V14.584C151.05 16.614 149.468 18.168 147.396 18.168ZM147.396 16.866C148.684 16.866 149.664 15.83 149.664 14.57C149.664 13.324 148.684 12.288 147.396 12.288C146.122 12.288 145.128 13.324 145.128 14.57C145.128 15.83 146.122 16.866 147.396 16.866ZM158.875 8.62V16.684H163.537V18H158.763C157.811 18 157.447 17.51 157.447 16.712V8.62H158.875ZM165.636 9.782C165.132 9.782 164.726 9.376 164.726 8.872C164.726 8.368 165.132 7.948 165.636 7.948C166.14 7.948 166.532 8.368 166.532 8.872C166.532 9.376 166.14 9.782 165.636 9.782ZM164.95 11.14H166.336V18H164.95V11.14ZM171.996 12.302C170.652 12.302 169.98 13.408 169.98 14.682V18H168.594V14.542C168.594 12.54 169.784 10.972 171.996 10.972C174.236 10.972 175.454 12.54 175.454 14.528V18H174.068V14.696C174.068 13.408 173.368 12.302 171.996 12.302ZM179.105 18H177.719V7.976H179.105V13.996H179.945C180.015 13.828 180.127 13.674 180.267 13.534L182.465 11.14H184.159L181.205 14.36C181.121 14.43 181.079 14.486 181.079 14.556C181.079 14.626 181.121 14.682 181.205 14.752L184.145 18H182.437L180.253 15.606C180.113 15.438 180.001 15.27 179.931 15.088H179.105V18Z" fill="#444444" />
            </svg>

          </button>
          <div className="action-buttons" style={{ display: 'flex', gap: '8px' }}>
            <button className="btn ghost" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
              <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M16.4085 18.3219C16.1998 18.3219 15.9983 18.3986 15.8424 18.5372C15.6864 18.6759 15.5868 18.867 15.5624 19.0743L15.5564 19.174V20.8781C15.5567 21.0952 15.6398 21.3041 15.7889 21.462C15.938 21.6199 16.1417 21.715 16.3585 21.7277C16.5753 21.7404 16.7888 21.6699 16.9553 21.5305C17.1219 21.3911 17.2289 21.1934 17.2545 20.9777L17.2605 20.8781V19.174C17.2605 18.948 17.1707 18.7313 17.011 18.5715C16.8512 18.4117 16.6344 18.3219 16.4085 18.3219ZM9.38504 11.4016C9.23832 11.2549 9.04311 11.1667 8.83604 11.1537C8.62897 11.1407 8.42427 11.2037 8.26033 11.3309L8.18024 11.4016L6.37305 13.2096C5.50813 14.0755 5.01626 15.2454 5.00258 16.4691C4.98891 17.6929 5.45452 18.8735 6.29988 19.7585C7.14524 20.6434 8.30326 21.1626 9.52638 21.2049C10.7495 21.2473 11.9407 20.8095 12.8452 19.9851L13.0003 19.8369L14.8075 18.0297C14.9619 17.8767 15.052 17.6705 15.0594 17.4532C15.0668 17.236 14.9908 17.0241 14.8471 16.861C14.7034 16.6979 14.5028 16.5959 14.2863 16.5759C14.0699 16.5559 13.854 16.6193 13.6828 16.7533L13.6027 16.824L11.7955 18.6321C11.247 19.1808 10.5062 19.4942 9.73048 19.5057C8.95471 19.5172 8.20501 19.2259 7.6405 18.6936C7.07599 18.1614 6.74113 17.4301 6.707 16.655C6.67287 15.8799 6.94216 15.122 7.4577 14.5422L7.57784 14.4144L9.38504 12.6072C9.46426 12.5281 9.5271 12.4341 9.56998 12.3307C9.61286 12.2272 9.63493 12.1164 9.63493 12.0044C9.63493 11.8924 9.61286 11.7816 9.56998 11.6781C9.5271 11.5747 9.46426 11.4807 9.38504 11.4016ZM18.9646 16.6178C18.7474 16.6181 18.5386 16.7012 18.3806 16.8503C18.2227 16.9994 18.1277 17.2031 18.115 17.4199C18.1022 17.6367 18.1728 17.8502 18.3122 18.0167C18.4516 18.1833 18.6493 18.2903 18.8649 18.3159L18.9646 18.3219H19.8167C20.0338 18.3217 20.2427 18.2385 20.4006 18.0894C20.5585 17.9403 20.6536 17.7366 20.6663 17.5198C20.679 17.303 20.6085 17.0895 20.4691 16.923C20.3297 16.7565 20.132 16.6494 19.9163 16.6238L19.8167 16.6178H18.9646ZM15.4107 10.7992C15.264 10.6525 15.0688 10.5644 14.8617 10.5513C14.6547 10.5383 14.45 10.6013 14.286 10.7285L14.2051 10.7992L10.5907 14.4144C10.4379 14.5678 10.3491 14.7735 10.3425 14.9899C10.3359 15.2063 10.4119 15.417 10.5551 15.5794C10.6983 15.7418 10.8979 15.8436 11.1134 15.8641C11.3289 15.8846 11.5441 15.8224 11.7154 15.6899L11.7955 15.6192L15.4107 12.0048C15.4899 11.9257 15.5528 11.8317 15.5957 11.7283C15.6385 11.6249 15.6606 11.514 15.6606 11.402C15.6606 11.29 15.6385 11.1792 15.5957 11.0757C15.5528 10.9723 15.4899 10.8783 15.4107 10.7992ZM19.6284 6.58155C18.7756 5.72884 17.627 5.23769 16.4214 5.21023C15.2158 5.18278 14.046 5.62114 13.1553 6.43414L13.0003 6.5824L11.1931 8.38874C11.0386 8.54172 10.9485 8.74794 10.9411 8.96519C10.9338 9.18244 11.0097 9.3943 11.1534 9.55739C11.2971 9.72048 11.4978 9.82248 11.7142 9.84251C11.9307 9.86253 12.1466 9.79907 12.3178 9.66511L12.3979 9.59439L14.2051 7.78719C14.7536 7.23846 15.4943 6.92508 16.2701 6.91358C17.0458 6.90208 17.7955 7.19337 18.36 7.72561C18.9246 8.25785 19.2594 8.98914 19.2935 9.76424C19.3277 10.5393 19.0584 11.2972 18.5428 11.877L18.4227 12.0048L16.6155 13.8112C16.4611 13.9641 16.3709 14.1704 16.3636 14.3876C16.3562 14.6049 16.4321 14.8167 16.5759 14.9798C16.7196 15.1429 16.9202 15.2449 17.1366 15.2649C17.3531 15.285 17.569 15.2215 17.7402 15.0875L17.8203 15.0168L19.6275 13.2096C20.5063 12.3308 21 11.1388 21 9.89601C21 8.65317 20.5063 7.46124 19.6275 6.5824L19.6284 6.58155ZM6.18389 8.09734C5.95792 8.09734 5.74119 8.18711 5.5814 8.3469C5.42161 8.50669 5.33185 8.72341 5.33185 8.94939C5.33185 9.17536 5.42161 9.39208 5.5814 9.55187C5.74119 9.71166 5.95792 9.80143 6.18389 9.80143H7.03594C7.26192 9.80143 7.47864 9.71166 7.63843 9.55187C7.79822 9.39208 7.88799 9.17536 7.88799 8.94939C7.88799 8.72341 7.79822 8.50669 7.63843 8.3469C7.47864 8.18711 7.26192 8.09734 7.03594 8.09734H6.18389ZM9.59208 4.68915C9.38339 4.68918 9.18196 4.76579 9.02601 4.90447C8.87005 5.04315 8.77042 5.23424 8.746 5.44151L8.74004 5.5412V7.24529C8.74028 7.46246 8.82343 7.67134 8.97252 7.82926C9.1216 7.98717 9.32535 8.0822 9.54215 8.09493C9.75895 8.10766 9.97242 8.03712 10.139 7.89773C10.3055 7.75835 10.4125 7.56063 10.4382 7.34498L10.4441 7.24529V5.5412C10.4441 5.31522 10.3544 5.0985 10.1946 4.93871C10.0348 4.77892 9.81806 4.68915 9.59208 4.68915Z" fill="#C80000" />
              </svg>

            </button>
            <button className="btn primary" onClick={handleInsert} disabled={!url.trim()} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
              <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path fill-rule="evenodd" clip-rule="evenodd" d="M20.9551 7.25947C21.1894 7.49388 21.321 7.81176 21.321 8.14322C21.321 8.47467 21.1894 8.79256 20.9551 9.02697L11.5859 18.3961C11.4621 18.52 11.3151 18.6182 11.1533 18.6852C10.9915 18.7523 10.8181 18.7868 10.643 18.7868C10.4679 18.7868 10.2945 18.7523 10.1327 18.6852C9.97088 18.6182 9.82388 18.52 9.70006 18.3961L5.04506 13.742C4.92567 13.6267 4.83045 13.4887 4.76494 13.3362C4.69942 13.1837 4.66494 13.0197 4.6635 12.8537C4.66206 12.6877 4.69368 12.5231 4.75654 12.3695C4.81939 12.2159 4.9122 12.0763 5.02957 11.959C5.14693 11.8416 5.2865 11.7488 5.44012 11.6859C5.59374 11.6231 5.75834 11.5915 5.92431 11.5929C6.09029 11.5943 6.25431 11.6288 6.40682 11.6943C6.55932 11.7599 6.69725 11.8551 6.81256 11.9745L10.6426 15.8045L19.1867 7.25947C19.3028 7.14331 19.4406 7.05116 19.5924 6.98829C19.7441 6.92543 19.9067 6.89307 20.0709 6.89307C20.2351 6.89307 20.3977 6.92543 20.5494 6.98829C20.7011 7.05116 20.839 7.14331 20.9551 7.25947Z" fill="#218710" />
              </svg>

            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PreviewLinkModal;