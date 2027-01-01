import { neon } from "@neondatabase/serverless";

export default async (req, context) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const body = await req.json();
    const { full_name, student_id, phone, email, password } = body;

    if (!full_name || !student_id || !phone || !email || !password) {
      return json({ error: "All fields are required." }, 400);
    }

    // Student ID must end with /24J, /24M, /24S ... /27S
    if (!/\/(24|25|26|27)[JMS]$/i.test(student_id)) {
      return json({ error: "Invalid Student ID. Must end with /24J, /24M, /24S ... /27S." }, 400);
    }

    // Safaricom phone validation
    let p = phone.replace(/[\s-()]/g, "");
    if (p.startsWith("+254")) p = "0" + p.slice(4);
    else if (p.startsWith("254")) p = "0" + p.slice(3);
    else if (p.startsWith("7") || p.startsWith("1")) p = "0" + p;
    const phoneOk = /^(07(0[0-9]|1[0-9]|2[0-9]|4[0-3]|4[5-6]|48|5[7-9]|6[8-9]|9[0-9])|011[0-5])[0-9]{6}$/.test(p);
    if (!phoneOk) {
      return json({ error: "Enter a valid Safaricom number (07..., 01..., or +254...)." }, 400);
    }

    const sql = neon(process.env.DATABASE_URL);

    // Check duplicates
    const existing = await sql`
      SELECT id FROM registrations
      WHERE student_id = ${student_id.toUpperCase()}
         OR phone = ${p}
         OR email = ${email.toLowerCase()}
      LIMIT 1
    `;
    if (existing.length > 0) {
      return json({ error: "Already registered with these details." }, 409);
    }

    // Insert
    await sql`
      INSERT INTO registrations (full_name, student_id, phone, email, password, approved, voted)
      VALUES (${full_name}, ${student_id.toUpperCase()}, ${p}, ${email.toLowerCase()}, ${password}, false, false)
    `;

    return json({ success: true }, 200);
  } catch (err) {
    return json({ error: err.message }, 500);
  }
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
