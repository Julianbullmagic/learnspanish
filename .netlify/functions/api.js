// netlify/functions/api.js
const { createClient } = require('@supabase/supabase-js');
const fetch = require('node-fetch');

// Initialize Supabase client
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('⚠️ Missing Supabase credentials');
}
if (!OPENAI_API_KEY) {
  console.error('⚠️ Missing OpenAI API key');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Main handler
exports.handler = async (event, context) => {
  const { httpMethod, path } = event;

  // Parse body if present
  let body;
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch (e) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'Invalid JSON' })
    };
  }

  // === GET /vocab ===
  if (httpMethod === 'GET' && path === '/vocab') {
    try {
      const { data, error } = await supabase
        .from('spanish_vocab')
        .select('*')
        .order('created_at');
      if (error) throw error;
      return {
        statusCode: 200,
        body: JSON.stringify({ success: true, data }),
        headers: { 'Content-Type': 'application/json' }
      };
    } catch (err) {
      console.error('Supabase error:', err);
      return {
        statusCode: 500,
        body: JSON.stringify({ success: false, error: 'Failed to load vocabulary' }),
        headers: { 'Content-Type': 'application/json' }
      };
    }
  }

  // === POST /vocab ===
  if (httpMethod === 'POST' && path === '/vocab') {
    const { word, translation } = body;
    if (!word || !translation) {
      return {
        statusCode: 400,
        body: JSON.stringify({ success: false, error: 'Missing word or translation' }),
        headers: { 'Content-Type': 'application/json' }
      };
    }
    try {
      const { data, error } = await supabase
        .from('spanish_vocab')
        .insert([{ word, translation }]);
      if (error) throw error;
      return {
        statusCode: 200,
        body: JSON.stringify({ success: true, data }),
        headers: { 'Content-Type': 'application/json' }
      };
    } catch (err) {
      console.error('Supabase insert error:', err);
      return {
        statusCode: 500,
        body: JSON.stringify({ success: false, error: 'Failed to add word' }),
        headers: { 'Content-Type': 'application/json' }
      };
    }
  }

  // === POST /ai/generate ===
  if (httpMethod === 'POST' && path === '/ai/generate') {
    const { prompt } = body;
    if (!prompt) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Missing prompt' }),
        headers: { 'Content-Type': 'application/json' }
      };
    }
    try {
      const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' }
        })
      });

      if (!openaiRes.ok) {
        const err = await openaiRes.json();
        return {
          statusCode: 500,
          body: JSON.stringify({ error: 'OpenAI API error', details: err }),
          headers: { 'Content-Type': 'application/json' }
        };
      }

      const data = await openaiRes.json();
      return {
        statusCode: 200,
        body: JSON.stringify({ text: data.choices[0].message.content }),
        headers: { 'Content-Type': 'application/json' }
      };
    } catch (err) {
      console.error('AI generation error:', err);
      return {
        statusCode: 500,
        body: JSON.stringify({ error: 'Failed to generate response' }),
        headers: { 'Content-Type': 'application/json' }
      };
    }
  }

  // === 404 ===
  return {
    statusCode: 404,
    body: 'Not found',
    headers: { 'Content-Type': 'text/plain' }
  };
};