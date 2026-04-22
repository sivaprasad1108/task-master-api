const OpenAI = require('openai');

exports.generateDescription = async (req, res, next) => {
  if (!process.env.OPENAI_API_KEY)
    return res.status(503).json({ success: false, error: 'Set OPENAI_API_KEY to use AI features' });

  try {
    const { title, context } = req.body;
    const prompt = context ? `Title: "${title}"\nContext: ${context}` : `Title: "${title}"`;

    const ai = new OpenAI();
    const response = await ai.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 256,
      messages: [{
        role: 'user',
        content: `Write a 2-4 sentence task description for a project management tool. Be specific and actionable.\n\n${prompt}\n\nOnly output the description, nothing else.`,
      }],
    });

    res.json({ success: true, data: { description: response.choices[0]?.message?.content?.trim() || '' } });
  } catch (err) {
    next(err);
  }
};

exports.summarizeTask = async (req, res, next) => {
  if (!process.env.OPENAI_API_KEY)
    return res.status(503).json({ success: false, error: 'Set OPENAI_API_KEY to use AI features' });

  try {
    const { title, description, comments = [] } = req.body;
    const commentPart = comments.length
      ? `\nComments:\n${comments.map((c, i) => `${i + 1}. ${c}`).join('\n')}`
      : '';

    const ai = new OpenAI();
    const response = await ai.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 200,
      messages: [{
        role: 'user',
        content: `Summarize this task in 1-2 sentences.\n\nTitle: "${title}"\nDescription: ${description || '(none)'}${commentPart}\n\nOnly output the summary.`,
      }],
    });

    res.json({ success: true, data: { summary: response.choices[0]?.message?.content?.trim() || '' } });
  } catch (err) {
    next(err);
  }
};
