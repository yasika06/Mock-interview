import json
from typing import Optional
from openai import AsyncOpenAI
from app.core.config import settings
from app.models.interview import Domain

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

DOMAIN_LABELS = {
    Domain.software_dev: "Software Development",
    Domain.web_dev: "Web Development",
    Domain.ai_ml: "AI/ML (Artificial Intelligence and Machine Learning)",
    Domain.hr: "Human Resources",
    Domain.aptitude: "Aptitude and Logical Reasoning",
}

SYSTEM_PROMPT = """You are an expert technical interviewer with 15+ years of experience conducting 
interviews at top technology companies. You create precise, relevant interview questions and evaluate 
answers objectively and constructively. Always respond with valid JSON."""


async def generate_questions(domain: Domain, difficulty: str, count: int) -> list[dict]:
    """Generate interview questions using GPT-4."""
    domain_label = DOMAIN_LABELS.get(domain, domain.value)

    prompt = f"""Generate {count} unique interview questions for a {difficulty} level {domain_label} interview.

Return a JSON array with exactly {count} objects, each having:
- "text": the question text
- "expected_keywords": array of 3-5 key concepts/terms expected in a good answer
- "follow_ups": array of 1-2 potential follow-up questions

Focus on practical, real-world scenarios. Mix conceptual and applied questions.
Return ONLY the JSON array, no other text."""

    try:
        response = await client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
            temperature=0.8,
            response_format={"type": "json_object"},
        )
        content = response.choices[0].message.content
        data = json.loads(content)
        # Handle both {"questions": [...]} and direct array
        if isinstance(data, dict):
            questions = data.get("questions", list(data.values())[0])
        else:
            questions = data
        return questions[:count]
    except Exception as e:
        print(f"OpenAI question generation error: {e}")
        return _get_fallback_questions(domain, count)


async def generate_followup(question: str, answer: str, domain: Domain) -> Optional[str]:
    """Generate a contextual follow-up question based on the candidate's answer."""
    domain_label = DOMAIN_LABELS.get(domain, domain.value)

    prompt = f"""You are interviewing a candidate for a {domain_label} position.

Original Question: {question}

Candidate's Answer: {answer}

Based on this answer, generate ONE insightful follow-up question that:
1. Probes deeper into something the candidate mentioned
2. Uncovers gaps in their understanding
3. Is relevant to {domain_label}

Return JSON: {{"follow_up": "your question here"}}"""

    try:
        response = await client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
            temperature=0.7,
            response_format={"type": "json_object"},
        )
        data = json.loads(response.choices[0].message.content)
        return data.get("follow_up")
    except Exception as e:
        print(f"Follow-up generation error: {e}")
        return None


async def evaluate_answer(question: str, answer: str, domain: str) -> dict:
    """Evaluate a candidate's answer using GPT-4."""
    if not answer or len(answer.strip()) < 10:
        return {
            "technical_score": 0,
            "communication_score": 0,
            "confidence_score": 0,
            "completeness_score": 0,
            "strengths": [],
            "improvements": ["No answer provided or answer too short"],
            "follow_up_question": None,
            "detailed_feedback": "No substantive answer was provided.",
        }

    prompt = f"""Evaluate this interview answer for a {domain} position.

Question: {question}

Candidate's Answer: {answer}

Score each dimension from 0-100:
- technical_score: Accuracy, depth, and correctness of technical content (weight: 40%)
- communication_score: Clarity, structure, and articulation (weight: 25%)
- confidence_score: Decisiveness, certainty, and conviction in the answer (weight: 20%)  
- completeness_score: How thoroughly the question was addressed (weight: 15%)

Return JSON:
{{
  "technical_score": <0-100>,
  "communication_score": <0-100>,
  "confidence_score": <0-100>,
  "completeness_score": <0-100>,
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement 1", "improvement 2"],
  "follow_up_question": "a relevant follow-up question or null",
  "detailed_feedback": "2-3 sentence constructive feedback paragraph"
}}"""

    try:
        response = await client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
            temperature=0.3,
            response_format={"type": "json_object"},
        )
        return json.loads(response.choices[0].message.content)
    except Exception as e:
        print(f"Answer evaluation error: {e}")
        # Return mock scores for development without API key
        return {
            "technical_score": 65,
            "communication_score": 70,
            "confidence_score": 60,
            "completeness_score": 65,
            "strengths": ["Demonstrated basic understanding", "Clear communication"],
            "improvements": ["Could provide more specific examples", "Elaborate on technical details"],
            "follow_up_question": "Can you elaborate on that with a real-world example?",
            "detailed_feedback": "The answer shows foundational knowledge. Adding concrete examples and deeper technical detail would significantly strengthen the response.",
        }


async def generate_final_report(session_data: dict, answers: list[dict]) -> dict:
    """Generate a comprehensive final interview report."""
    answers_summary = "\n".join([
        f"Q{i+1}: {a['question_text']}\nA: {a.get('transcript', 'No answer')}\n"
        f"Scores - Technical: {a.get('technical_score', 0)}, "
        f"Communication: {a.get('communication_score', 0)}, "
        f"Confidence: {a.get('confidence_score', 0)}"
        for i, a in enumerate(answers)
    ])

    prompt = f"""Generate a comprehensive interview performance report.

Domain: {session_data['domain']}
Difficulty: {session_data['difficulty']}
Total Questions: {len(answers)}

Q&A Summary:
{answers_summary}

Provide a holistic assessment. Return JSON:
{{
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "improvements": ["area 1", "area 2", "area 3"],
  "summary": "3-4 sentence overall assessment",
  "skill_breakdown": {{
    "problem_solving": <0-100>,
    "communication": <0-100>,
    "technical_depth": <0-100>,
    "confidence": <0-100>,
    "domain_expertise": <0-100>
  }}
}}"""

    try:
        response = await client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
            temperature=0.4,
            response_format={"type": "json_object"},
        )
        return json.loads(response.choices[0].message.content)
    except Exception as e:
        print(f"Report generation error: {e}")
        return {
            "strengths": ["Good communication", "Shows domain knowledge", "Engaged throughout"],
            "improvements": ["Provide more examples", "Deeper technical detail", "Structure answers better"],
            "summary": "The candidate demonstrated reasonable knowledge of the domain. With more preparation and practice, they can significantly improve their interview performance.",
            "skill_breakdown": {
                "problem_solving": 65,
                "communication": 70,
                "technical_depth": 60,
                "confidence": 65,
                "domain_expertise": 62,
            },
        }


def _get_fallback_questions(domain: Domain, count: int) -> list[dict]:
    """Fallback questions when OpenAI is unavailable."""
    fallbacks = {
        Domain.software_dev: [
            {"text": "Explain the difference between process and thread.", "expected_keywords": ["memory", "concurrency", "OS"], "follow_ups": ["How do you handle race conditions?"]},
            {"text": "What is Big O notation? Give examples.", "expected_keywords": ["complexity", "O(n)", "algorithm"], "follow_ups": ["What's the complexity of binary search?"]},
            {"text": "Describe the SOLID principles.", "expected_keywords": ["single responsibility", "open-closed", "liskov"], "follow_ups": ["Give an example of violating SRP."]},
            {"text": "What is the difference between stack and heap memory?", "expected_keywords": ["stack", "heap", "memory allocation"], "follow_ups": ["When does a stack overflow occur?"]},
            {"text": "Explain REST API design principles.", "expected_keywords": ["stateless", "HTTP methods", "resources"], "follow_ups": ["How would you version an API?"]},
        ],
        Domain.web_dev: [
            {"text": "Explain the difference between var, let, and const in JavaScript.", "expected_keywords": ["scope", "hoisting", "block"], "follow_ups": ["What is the temporal dead zone?"]},
            {"text": "How does the browser's event loop work?", "expected_keywords": ["call stack", "event queue", "microtasks"], "follow_ups": ["What is the difference between setTimeout and Promise?"]},
            {"text": "What is CSS specificity?", "expected_keywords": ["selector", "weight", "cascade"], "follow_ups": ["How do you handle CSS conflicts?"]},
            {"text": "Explain the virtual DOM in React.", "expected_keywords": ["diffing", "reconciliation", "performance"], "follow_ups": ["When would you use useMemo?"]},
            {"text": "What is CORS and how do you handle it?", "expected_keywords": ["cross-origin", "headers", "preflight"], "follow_ups": ["What are CORS security implications?"]},
        ],
        Domain.ai_ml: [
            {"text": "Explain overfitting and how to prevent it.", "expected_keywords": ["regularization", "dropout", "cross-validation"], "follow_ups": ["What is the bias-variance tradeoff?"]},
            {"text": "What is gradient descent?", "expected_keywords": ["learning rate", "loss function", "optimization"], "follow_ups": ["What is Adam optimizer?"]},
            {"text": "Explain the transformer architecture.", "expected_keywords": ["attention", "encoder", "decoder"], "follow_ups": ["What is self-attention?"]},
            {"text": "What is the difference between supervised and unsupervised learning?", "expected_keywords": ["labels", "clustering", "classification"], "follow_ups": ["Give an example of each."]},
            {"text": "Explain precision and recall.", "expected_keywords": ["true positive", "false positive", "F1 score"], "follow_ups": ["When would you optimize for recall over precision?"]},
        ],
        Domain.hr: [
            {"text": "Tell me about a time you handled a conflict with a colleague.", "expected_keywords": ["communication", "resolution", "outcome"], "follow_ups": ["What would you do differently?"]},
            {"text": "Describe your greatest professional achievement.", "expected_keywords": ["impact", "challenge", "result"], "follow_ups": ["How did you measure success?"]},
            {"text": "Where do you see yourself in 5 years?", "expected_keywords": ["growth", "goals", "skills"], "follow_ups": ["How does this role help you get there?"]},
            {"text": "What is your biggest weakness?", "expected_keywords": ["self-awareness", "improvement", "action"], "follow_ups": ["What steps have you taken to improve?"]},
            {"text": "Why do you want to work here?", "expected_keywords": ["company values", "role fit", "motivation"], "follow_ups": ["What do you know about our company?"]},
        ],
        Domain.aptitude: [
            {"text": "A train travels 60 km/h for 2 hours, then 80 km/h for 1.5 hours. What is the total distance?", "expected_keywords": ["distance", "speed", "time"], "follow_ups": ["What is the average speed?"]},
            {"text": "If APPLE = 50, MANGO = 56, what is CHERRY?", "expected_keywords": ["pattern", "sum", "ASCII"], "follow_ups": ["Explain your logic."]},
            {"text": "Find the next number: 2, 6, 12, 20, 30, ?", "expected_keywords": ["pattern", "differences", "sequence"], "follow_ups": ["What is the general formula?"]},
            {"text": "In a group of 40 people, 25 like tea, 20 like coffee, 10 like both. How many like neither?", "expected_keywords": ["sets", "union", "intersection"], "follow_ups": ["Draw a Venn diagram."]},
            {"text": "What comes next: A, C, F, J, O, ?", "expected_keywords": ["pattern", "alphabet", "differences"], "follow_ups": ["What are the position differences?"]},
        ],
    }
    questions = fallbacks.get(domain, fallbacks[Domain.software_dev])
    # Repeat to fill count if needed
    result = []
    while len(result) < count:
        result.extend(questions)
    return result[:count]
