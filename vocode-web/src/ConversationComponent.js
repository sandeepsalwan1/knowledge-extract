import React, { useState, useEffect } from 'react';
import { useConversation } from 'vocode';
import ReactMarkdown from 'react-markdown';

function jsonizeTranscript(transcripts) {
  return transcripts.map((t) => ({
    "role": t.sender,
    "content": t.text,
  }));
}

const ConversationComponent = () => {
  const [processedResult, setProcessedResult] = useState('');
  const backendHost = process.env.REACT_APP_BACKEND_HOST || 'localhost';
  const backendPort = process.env.REACT_APP_BACKEND_PORT || '3000';
  const wsUrl = `ws://${backendHost}:${backendPort}/conversation`;
  const httpUrl = `http://${backendHost}:${backendPort}`;

  const { status, start, stop, error, transcripts } = useConversation({
    backendUrl: wsUrl,
    audioDeviceConfig: {},
    subscribeTranscript: true,
  });

  const processTranscript = async (t) => {
    console.log("Processing transcript:", t);
    const messages = jsonizeTranscript(t);
    try {
      const response = await fetch(`${httpUrl}/process_transcript`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ conversation: messages }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log('Transcript processed successfully:', result);
      
      if (result.article) {
        setProcessedResult(result.article);
      } else {
        console.warn('No markdown content received from server');
        setProcessedResult('No markdown content received');
      }

    } catch (error) {
      console.error('Error processing transcript:', error);
      setProcessedResult('Error processing transcript');
    }
  };

  useEffect(() => {
    if (status === "idle" && transcripts.length > 0) {
      console.log("Conversation completed, processing transcript");
      processTranscript(transcripts);
    }
  }, [status, transcripts]);

  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      height: '100vh', 
      overflow: 'hidden',
      backgroundColor: '#2D3748',
      color: 'white'
    }}>
      <h1 style={{ textAlign: 'center', padding: '20px 0' }}>Talk & Turn It Into a Story</h1>
      <p style={{ textAlign: 'center', margin: 0 }}>Press Start, speak, then read your auto-made story on the left.</p>
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {processedResult && (
          <div style={{ 
            flex: 1, 
            padding: '20px', 
            overflowY: 'auto', 
            borderRight: '1px solid #4A5568'
          }}>
            <h2>Processed Result:</h2>
            <ReactMarkdown>{processedResult}</ReactMarkdown>
          </div>
        )}
        <div style={{ 
          flex: processedResult ? 1 : 2,
          padding: '20px', 
          display: 'flex', 
          flexDirection: 'column',
          overflowY: 'auto'
        }}>
          <p>Status: {status}</p>
          {status === "idle" && transcripts.length === 0 && <p>Press Start to talk!</p>}
          {status === "error" && error && <p>Error: {error.message}</p>}
          
          <button
            style={{
              padding: '10px 20px',
              margin: '10px 0',
              backgroundColor: '#4299E1',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
            disabled={["connecting"].includes(status)}
            onClick={status === "connected" ? stop : start}
          >
            {status === "connected" ? "Stop" : "Start"}
          </button>
          <details style={{ marginBottom: '10px' }}>
            <summary>Text Mode (no microphone)</summary>
            <TextMode onSubmit={setProcessedResult} httpUrl={httpUrl} />
          </details>
          <ul style={{ 
            listStyle: 'none', 
            padding: 0, 
            margin: 0, 
            flex: 1, 
            overflowY: 'auto' 
          }}>
            {transcripts.map((transcript, index) => (
              <li key={index} style={{ marginBottom: '10px' }}>
                <strong>{transcript.sender}:</strong> {transcript.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

function TextMode({ onSubmit, httpUrl }) {
  const [text, setText] = useState('Tell me about space rockets!');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      const payload = { conversation: [
        { role: 'user', content: text }
      ] };
      const res = await fetch(`${httpUrl}/process_transcript`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      onSubmit(json.article || 'No result');
    } catch (e) {
      onSubmit('Error in text mode');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ background: '#1A202C', padding: '10px', borderRadius: '8px' }}>
      <label htmlFor="textMode" style={{ display: 'block', marginBottom: '6px' }}>
        Type something to turn into a short story:
      </label>
      <textarea
        id="textMode"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        style={{ width: '100%', padding: '8px', borderRadius: '6px' }}
      />
      <button
        onClick={submit}
        disabled={loading}
        style={{ marginTop: '8px', padding: '8px 12px', background: '#48BB78', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
      >
        {loading ? 'Making story...' : 'Make Story'}
      </button>
    </div>
  );
}

export default ConversationComponent;
