import { useState } from "react";
import { useNavigate } from "react-router-dom";
import useAuth from "../../hooks/useAuth";
import "../../auth.css";

export default function LoginForm() {
  const [badgeId, setBadgeId] = useState("");
  const [passcode, setPasscode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (!badgeId.trim() || !passcode) {
      setError("Please enter both Operator Badge ID and Security Passcode.");
      return;
    }

    try {
      setLoading(true);
      await login(badgeId.trim(), passcode);
      navigate("/dashboard");
    } catch (err) {
      const errorMsg =
        err.response?.data?.message || err.message || "Authentication failed. Invalid credentials.";
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="vx-login-card">
      
      {/* Access Tag */}
      <div className="vx-access-code-badge">
        TERMINAL ACCESS CODE: 0x99A
      </div>

      {/* Title & Description */}
      <h2 className="vx-card-title">
        Operator Authentication
      </h2>
      <p className="vx-card-desc">
        Provide assigned security credentials to enter the live spatial oversight terminal.
      </p>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: "8px",
            padding: "8px 12px",
            marginBottom: "12px",
            color: "#991b1b",
            fontSize: "11px",
            fontFamily: "var(--vx-mono, monospace)",
          }}
        >
          <svg className="w-4 h-4 shrink-0 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Operator Badge ID or Work Email */}
      <div className="vx-field-group">
        <label className="vx-field-label">
          Operator Badge ID or Work Email
        </label>

        <div className="vx-input-box">
          <svg className="vx-input-icon w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
          </svg>
          <input
            type="text"
            value={badgeId}
            onChange={(e) => setBadgeId(e.target.value)}
            placeholder="OP-7731-DISPATCH"
            required
            className="vx-input-field"
            disabled={loading}
          />
        </div>

        <div className="vx-helper-row">
          <span className="vx-helper-format">FORMAT: OP-[4-DIGIT]-[ROLE]</span>
          <span className="vx-helper-status">BADGE IDENTIFIED</span>
        </div>
      </div>

      {/* Security Passcode */}
      <div className="vx-field-group">
        <div className="vx-label-row">
          <label className="vx-field-label" style={{ marginBottom: 0 }}>
            Security Passcode
          </label>
          <button type="button" className="vx-forgot-link">
            Forgot credentials?
          </button>
        </div>

        <div className="vx-input-box">
          <span className="vx-input-icon font-mono text-sm font-bold">✣</span>
          <input
            type={showPassword ? "text" : "password"}
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="••••••••••••"
            required
            className="vx-input-field"
            disabled={loading}
          />
          <svg
            onClick={() => setShowPassword(!showPassword)}
            className="vx-input-icon w-4 h-4 cursor-pointer hover:text-slate-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            title={showPassword ? "Hide passcode" : "Show passcode"}
          >
            {showPassword ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            )}
          </svg>
        </div>
      </div>

      {/* Remember Terminal Checkbox */}
      <div className="vx-remember-row">
        <label className="vx-remember-label">
          <input type="checkbox" className="vx-checkbox" />
          <span>Remember terminal for 12 hours</span>
        </label>
        <span className="vx-airgapped-tag">AIR-GAPPED</span>
      </div>

      {/* Access Command Center Submit Button */}
      <button
        type="submit"
        className="vx-submit-btn"
        disabled={loading}
        style={loading ? { opacity: 0.8, cursor: "wait" } : {}}
      >
        <span>{loading ? "Authenticating..." : "Access Command Center"}</span>
        <span style={{ fontSize: "16px", lineHeight: "1" }}>✱</span>
      </button>

      {/* Enterprise Verification Divider */}
      <div className="vx-divider-row">
        <div className="vx-divider-line" />
        <span className="vx-divider-text">ENTERPRISE VERIFICATION</span>
      </div>

      {/* FIDO2 Button - Disabled (Hardware authentication not implemented) */}
      <button
        type="button"
        disabled
        title="Hardware Security Key authentication (FIDO2) is not currently implemented"
        className="vx-fido-btn"
        style={{
          opacity: 0.5,
          cursor: "not-allowed",
        }}
      >
        <svg className="w-4 h-4 text-indigo-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
        <span>Authenticate with FIDO2 / Hardware Security Key (Disabled)</span>
      </button>

      {/* Card Technical Footer */}
      <div className="vx-card-footer">
        <span>HOST: SRV-NODE-04.LOCAL</span>
        <span>TLS 1.3 // ENCRYPTED</span>
      </div>

    </form>
  );
}
