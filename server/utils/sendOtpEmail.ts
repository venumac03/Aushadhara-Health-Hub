import nodemailer from "nodemailer";

export async function sendOtpEmail(email: string, otp: string) {

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  await transporter.sendMail({
    from: `"Aushadhara Health Hub" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Your Aushadhara OTP",
    text: `Your OTP code is: ${otp}`,
    html: `
      <h2>Your OTP: ${otp}</h2>
      <p>This code expires in 5 minutes.</p>
    `,
  });

}