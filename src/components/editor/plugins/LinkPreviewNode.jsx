import { DecoratorNode } from 'lexical';
import React from 'react';

export class LinkPreviewNode extends DecoratorNode {
  __url;
  __image;
  __previewType;

  static getType() {
    return 'link-preview';
  }

  static clone(node) {
    return new LinkPreviewNode(node.__url, node.__image, node.__previewType, node.__key);
  }

  constructor(url, image, previewType = 'text', key) {
    super(key);
    this.__url = url;
    this.__image = image;
    this.__previewType = previewType;
  }

  // Enhanced HTML export with better structure
  exportDOM() {
    const element = document.createElement('div');
    element.className = `link-preview-card link-preview-${this.__previewType}`;

    if (this.__previewType === 'embed') {
      const iframe = document.createElement('iframe');
      iframe.src = this.__url;
      iframe.title = 'embed-preview';
      iframe.style.width = '100%';
      iframe.style.height = '300px';
      iframe.style.border = 'none';
      iframe.style.borderRadius = '8px';
      iframe.setAttribute('sandbox', 'allow-same-origin allow-scripts allow-popups');
      element.appendChild(iframe);
    } else if (this.__previewType === 'image') {
      const container = document.createElement('div');
      const img = document.createElement('img');
      img.src = this.__image;
      img.alt = 'preview';
      img.style.maxWidth = '100px';
      img.style.height = 'auto';
      img.style.borderRadius = '8px';
      container.appendChild(img);

      if (this.__url !== this.__image) {
        const link = document.createElement('a');
        link.href = this.__url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = this.__url;
        link.style.display = 'block';
        link.style.marginTop = '8px';
        link.style.fontSize = '12px';
        link.style.color = '#666';
        link.style.textDecoration = 'none';
        container.appendChild(link);
      }
      element.appendChild(container);
    } else {
      const anchor = document.createElement('a');
      anchor.href = this.__url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = this.__url;
      anchor.style.textDecoration = 'none';
      anchor.style.color = '#007acc';
      anchor.style.fontSize = '14px';
      element.appendChild(anchor);
    }

    return { element };
  }

  // JSON export with validation
  exportJSON() {
    return {
      type: 'link-preview',
      version: 1,
      url: this.__url || '',
      image: this.__image || '',
      previewType: this.__previewType || 'text',
    };
  }

  // JSON import with fallback
  static importJSON(serializedNode) {
    const { url = '', image = '', previewType = 'text' } = serializedNode;
    return new LinkPreviewNode(url, image, previewType);
  }

  createDOM(config) {
    const div = document.createElement('div');
    div.className = 'link-preview-node';
    return div;
  }

  updateDOM() {
    return false; // Re-render via decorate for dynamic content
  }

  decorate() {
    return (
      <LinkPreviewComponent
        url={this.__url}
        image={this.__image}
        previewType={this.__previewType}
        
      />
    );
  }
}

// Optimized React component with better error handling and styling
const LinkPreviewComponent = ({ url, image, previewType }) => {
  const [error, setError] = React.useState(false);

  const handleError = () => {
    setError(true);
  };

  const renderEmbed = () => {
    if (error) {
      return (
        <div style={{ padding: '20px', textAlign: 'center', color: '#666', borderRadius: '8px', background: '#f9f9f9' }}>
          <p>Cannot display embed</p>
          <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: '#3b82f6', textDecoration: 'none' }}>
            Open link
          </a>
        </div>
      );
    }
    return (
      <iframe
        src={url}
        title="embed-preview"
        style={{
          width: '100%',
          height: '300px',
          border: 'none',
          borderRadius: '8px',
          background: '#f0f0f0', // Placeholder background
        }}
        frameBorder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        onError={handleError}
        onLoad={(e) => {
          try {
            const iframe = e.target;
            if (!iframe.contentDocument && !iframe.contentWindow) setError(true);
          } catch (err) {
            console.log('Cross-origin iframe restriction - this is normal');
          }
        }}
      />
    );
  };

  const renderImage = () => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
      <img
        src={image}
        alt="preview"
        style={{
          maxWidth: '100px',
          height: 'auto',
          borderRadius: '8px',
          objectFit: 'contain',
        }}
        onError={(e) => {
          e.currentTarget.style.opacity = '0.4';
          e.currentTarget.style.filter = 'grayscale(100%)';
        }}
      />
      {url !== image && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontSize: '12px',
            color: '#666',
            textDecoration: 'none',
            wordBreak: 'break-all',
          }}
        >
          {url}
        </a>
      )}
    </div>
  );

  const renderText = () => (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        textDecoration: 'none',
        color: '#007acc',
        fontSize: '14px',
        wordBreak: 'break-all',
      }}
    >
      {url}
    </a>
  );

  return (
    <div className={`link-preview-card link-preview-${previewType}`} style={{ width: '100%', border: '1px solid #ddd', borderRadius: '8px', background: 'rgba(246, 245, 251, 1)' }}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M3.77002 5.20833C3.77002 5.04257 3.83587 4.8836 3.95308 4.76639C4.07029 4.64918 4.22926 4.58333 4.39502 4.58333H15.6084C15.7741 4.58333 15.9331 4.64918 16.0503 4.76639C16.1675 4.8836 16.2334 5.04257 16.2334 5.20833V8.125C16.2334 8.29076 16.1675 8.44973 16.0503 8.56694C15.9331 8.68415 15.7741 8.75 15.6084 8.75H4.39502C4.22926 8.75 4.07029 8.68415 3.95308 8.56694C3.83587 8.44973 3.77002 8.29076 3.77002 8.125V5.20833ZM5.02002 5.83333V7.5H14.9834V5.83333H5.02002ZM11.8584 9.9825C11.6926 9.9825 11.5336 10.0483 11.4164 10.1656C11.2992 10.2828 11.2334 10.4417 11.2334 10.6075V14.3575C11.2334 14.7025 11.5125 14.9825 11.8584 14.9825H15.6084C15.7741 14.9825 15.9331 14.9167 16.0503 14.7994C16.1675 14.6822 16.2334 14.5233 16.2334 14.3575V10.6075C16.2334 10.4417 16.1675 10.2828 16.0503 10.1656C15.9331 10.0483 15.7741 9.9825 15.6084 9.9825H11.8584ZM12.4834 13.7325V11.2325H14.9834V13.7325H12.4834ZM3.77002 11.0417C3.77002 10.8759 3.83587 10.7169 3.95308 10.5997C4.07029 10.4825 4.22926 10.4167 4.39502 10.4167H9.37502C9.54078 10.4167 9.69975 10.4825 9.81696 10.5997C9.93417 10.7169 10 10.8759 10 11.0417C10 11.2074 9.93417 11.3664 9.81696 11.4836C9.69975 11.6008 9.54078 11.6667 9.37502 11.6667H4.39502C4.22926 11.6667 4.07029 11.6008 3.95308 11.4836C3.83587 11.3664 3.77002 11.2074 3.77002 11.0417ZM4.39502 13.3333C4.22926 13.3333 4.07029 13.3992 3.95308 13.5164C3.83587 13.6336 3.77002 13.7926 3.77002 13.9583C3.77002 14.1241 3.83587 14.2831 3.95308 14.4003C4.07029 14.5175 4.22926 14.5833 4.39502 14.5833H9.37502C9.54078 14.5833 9.69975 14.5175 9.81696 14.4003C9.93417 14.2831 10 14.1241 10 13.9583C10 13.7926 9.93417 13.6336 9.81696 13.5164C9.69975 13.3992 9.54078 13.3333 9.37502 13.3333H4.39502ZM1.66669 4.79167C1.66669 4.18388 1.90813 3.60098 2.3379 3.17121C2.76767 2.74144 3.35057 2.5 3.95835 2.5H16.0417C16.6495 2.5 17.2324 2.74144 17.6621 3.17121C18.0919 3.60098 18.3334 4.18388 18.3334 4.79167V15.2083C18.3334 15.8161 18.0919 16.399 17.6621 16.8288C17.2324 17.2586 16.6495 17.5 16.0417 17.5H3.95835C3.35057 17.5 2.76767 17.2586 2.3379 16.8288C1.90813 16.399 1.66669 15.8161 1.66669 15.2083V4.79167ZM3.95835 3.75C3.38335 3.75 2.91669 4.21667 2.91669 4.79167V15.2083C2.91669 15.7833 3.38335 16.25 3.95835 16.25H16.0417C16.6167 16.25 17.0834 15.7833 17.0834 15.2083V4.79167C17.0834 4.21667 16.6167 3.75 16.0417 3.75H3.95835Z" fill="#3C0061" />
      </svg>
      
      {previewType === 'embed' && renderEmbed()}
      {previewType === 'image' && renderImage()}
      {previewType === 'text' && renderText()}
    </div>
  );
};

export function $createLinkPreviewNode(url, image, previewType = 'text') {
  return new LinkPreviewNode(url || '', image || '', previewType || 'text');
}