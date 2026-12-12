import { Link } from "react-router-dom";
import { Check } from "lucide-react";

const plans = [
  {
    name: "Self-Paced Hub",
    price: "₦15,000",
    period: "/ month",
    description: "Ideal for independent learners who want structured videos and study materials.",
    features: [
      "Full access to recorded video library",
      "Downloadable PDF notes & worksheets",
      "Practice quizzes & revision guides",
      "In-app Q&A messaging (48h response)",
    ],
    featured: false,
  },
  {
    name: "Live Group Scholar",
    price: "₦35,000",
    period: "/ month",
    description: "Our most popular plan—combines live interactive classes with full portal access.",
    features: [
      "Everything in Self-Paced Hub",
      "Weekly live in-browser online classes",
      "Direct in-app tutor chat (no WhatsApp)",
      "Monthly progress reports",
    ],
    featured: true,
  },
  {
    name: "1-on-1 Private Mastery",
    price: "₦75,000",
    period: "/ month",
    description: "Personalized pacing and dedicated exam prep tailored to one student.",
    features: [
      "Everything in Live Group Scholar",
      "Private 1-on-1 live online classes",
      "Custom study roadmap & exam drills",
      "Priority same-day tutor chat",
    ],
    featured: false,
  },
];

export default function Pricing() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <span className="text-xs uppercase tracking-widest text-gold font-bold">
          Pricing & Packages
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-navy mt-3 mb-4">
          Simple Plans for Real Results
        </h1>
        <p className="text-ink/75">
          Choose the learning track that fits your goals. Secure online payment powered by
          Paystack & Flutterwave.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-8 items-stretch">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`rounded-3xl p-8 flex flex-col justify-between border ${
              plan.featured
                ? "bg-navy text-cream border-gold shadow-2xl scale-[1.02]"
                : "bg-white text-navy border-navy/10 shadow-sm"
            }`}
          >
            <div>
              {plan.featured && (
                <span className="inline-block px-3 py-1 rounded-full bg-gold text-navy text-xs font-bold mb-4">
                  Most Popular
                </span>
              )}
              <h2 className="text-2xl font-bold">{plan.name}</h2>
              <p className={`text-sm mt-2 ${plan.featured ? "text-cream/75" : "text-ink/70"}`}>
                {plan.description}
              </p>

              <div className="my-6 flex items-baseline gap-1">
                <span className="text-4xl font-bold font-serif">{plan.price}</span>
                <span className={`text-sm ${plan.featured ? "text-cream/70" : "text-ink/60"}`}>
                  {plan.period}
                </span>
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-sm">
                    <Check className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to="/signup"
              className={`block w-full text-center py-3.5 rounded-xl font-bold transition-colors ${
                plan.featured
                  ? "bg-gold text-navy hover:bg-gold-light"
                  : "bg-navy text-cream hover:bg-navy-light"
              }`}
            >
              Get Started
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}