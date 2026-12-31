import { usePortalTranslator, PortalText, PortalElement } from "../../../common/PortalTranslation";
import React, { useEffect, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { useDoctorUser } from "../../doctorApi.js";
import axios from "../../../../axiosConfig.js";
import { API_BASE_URL, getAuthToken } from "../../doctorApi.js";
import "./ClinicSettings.css";
import "../../ClinicQrPages.css";
import ClinicFeeFields from '../../ClinicFeeFields.jsx';
import { feeCurrency, validFee } from '../../../../utils/consultationCurrency.js';
import { localizeQr } from '../../../../utils/localQr.js';
import { createClinicQrPoster } from '../../../../utils/clinicQrPoster.js';

export default function ClinicSettings() {
  const translateUi = usePortalTranslator();
  const [clinicName, setClinicName] = useState("");
  const [fee, setFee] = useState('');
  const [videoFee, setVideoFee] = useState('0');
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [openingTime, setOpeningTime] = useState("");
  const [closingTime, setClosingTime] = useState("");
  const [location, setLocation] = useState({ lat: null, lng: null, accuracy: null, capturedAt: null });
  const [photos, setPhotos] = useState([]);
  const [clinicLogo, setClinicLogo] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  useEffect(() => {
    if (!clinicLogo) { setLogoPreview(''); return; }
    const url = URL.createObjectURL(clinicLogo);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [clinicLogo]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const [savedQr, setSavedQr] = useState(null);
  const [poster, setPoster] = useState('');
  const [posterError, setPosterError] = useState('');

  const authUser = useDoctorUser();
  const storedUser = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('authUser') || 'null') : null;
  const user = authUser || storedUser;
  useEffect(() => {
    let active = true;
    setPoster(''); setPosterError('');
    if (savedQr?.walkinQrCode) {
      createClinicQrPoster({ qrDataUrl: savedQr.walkinQrCode, clinicName: savedQr.name, doctorName: savedQr.doctorName, logoUrl: savedQr.clinic?.clinic_logo ? new URL(savedQr.clinic.clinic_logo, API_BASE_URL.replace(/\/api\/?$/, '') + '/').href : undefined })
        .then(data => { if (active) setPoster(data); })
        .catch(err => { if (active) setPosterError(err.message); });
    }
    return () => { active = false; };
  }, [savedQr]);
  
  const extractDoctorId = (userObj) => {
    if (!userObj) return '';
    return (
      userObj.id ||
      userObj.user_id ||
      userObj.doctor_id ||
      userObj._id ||
      userObj.userId ||
      userObj.doctorId ||
      userObj.Id ||
      ''
    );
  };
  
  const doctorId = extractDoctorId(user);

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert(translateUi("Geolocation not supported"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          capturedAt: new Date(pos.timestamp || Date.now()).toISOString(),
        });
      },
      () => alert(translateUi("Unable to fetch current location")),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 1);
    if (files.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setMessage('Choose a JPG, PNG or WebP clinic image of 5 MB or smaller.');
      setStatus('failed'); e.target.value = ''; return;
    }
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    setPhotos(files);

    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
  };

  const handleSave = async () => {
    if (['loading', 'succeeded', 'partial'].includes(status)) return;
    const token = getAuthToken();

    if (!clinicName || !phone || !address || !doctorId || !openingTime || !closingTime) {
      const missingFields = [];
      if (!clinicName) missingFields.push('Clinic Name');
      if (!phone) missingFields.push('Phone');
      if (!address) missingFields.push('Address');
      if (!openingTime) missingFields.push('Opening Time');
      if (!closingTime) missingFields.push('Closing Time');
      if (!doctorId) missingFields.push('Doctor ID (not logged in or ID missing)');
      
      const errorMsg = `Missing: ${missingFields.join(', ')}. Doctor ID: "${doctorId}"`;
      setMessage(errorMsg);
      setStatus('failed');
      console.log('Validation failed:', errorMsg);
      return;
    }

    if (openingTime === closingTime) {
      setMessage('Opening and closing times must be different.'); setStatus('failed'); return;
    }

    if (fee === '' || fee == null || !validFee(fee, feeCurrency(user || {}) || 'INR')) {
      setMessage('Enter a valid clinic fee in your profile currency.'); setStatus('failed'); return;
    }
    if (!validFee(videoFee, feeCurrency(user || {}) || 'INR')) { setMessage('Enter a valid video additional fee.'); setStatus('failed'); return; }
    const formData = new FormData();
    formData.append('fee', fee);
    formData.append('videoConsultationAdditionalFee', videoFee);
    formData.append('doctor_id', doctorId);
    formData.append('clinic_name', clinicName);
    formData.append('phone_number', phone);
    formData.append('location', address);
    if (location.lat != null && location.lng != null) {
      formData.append('latitude', location.lat);
      formData.append('longitude', location.lng);
      if (location.accuracy != null) formData.append('location_accuracy', location.accuracy);
      if (location.capturedAt) formData.append('location_captured_at', location.capturedAt);
    }
    formData.append('opening_time', openingTime);
    formData.append('closing_time', closingTime);

    if (photos[0]) formData.append('clinic_photo', photos[0]);
    if (clinicLogo) formData.append('clinic_logo', clinicLogo);

    try {
      setStatus('loading');
      setMessage('Creating clinic...');

      const response = await axios.post(`${API_BASE_URL}/clinics`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const savedFee = response.data?.clinic?.fee;
      const feeSaved = savedFee != null && Number(savedFee) === Number(fee) && Number(response.data?.clinic?.videoConsultationAdditionalFee ?? 0) === Number(videoFee);
      const hoursSaved = response.data?.clinic?.opening_time === openingTime && response.data?.clinic?.closing_time === closingTime;
      setStatus(feeSaved && hoursSaved ? 'succeeded' : 'partial');
      setMessage(feeSaved && hoursSaved
        ? 'Clinic created successfully. Its walk-in QR is ready.'
        : 'Clinic was created, but its fee or hours could not be confirmed. Open Edit Clinic to check and save them, or contact support.');
      setSavedQr(await localizeQr({ ...response.data, name: clinicName }));
    } catch (error) {
      setStatus('failed');
      const serverMessage = error.response?.data?.message;
      const errorMessage = clinicLogo && serverMessage === 'Upload one image using clinic_photo'
        ? 'The connected backend does not yet support clinic logo uploads. Please update the backend before adding a clinic with a logo.'
        : serverMessage || error.message || 'Failed to create clinic';
      setMessage(errorMessage);
      console.error('Clinic creation error:', error);
    }
  };

  const handleCancel = () => {
    setFee('');
    setVideoFee('0');
    setClinicName("");
    setPhone("");
    setAddress("");
    setOpeningTime("");
    setClosingTime("");
    setLocation({ lat: null, lng: null, accuracy: null, capturedAt: null });
    setPhotos([]);
    setClinicLogo(null);
    setPreviewUrls([]);
    setStatus('idle');
    setMessage('');
    setSavedQr(null);
  };

  return (
    <div className="clinic-settings">
      <div className="clinic-settings-container">
        <div className="clinic-header">
          <h2><PortalText text={"Clinic Settings"} /></h2>
          <p><PortalText text={"Manage your clinic information and location"} /></p>
        </div>

        <div className="clinic-form">
          <ClinicFeeFields value={fee} onChange={setFee} videoFee={videoFee} onVideoFeeChange={setVideoFee} doctor={user} />
          {/* Clinic Name */}
          <div className="form-group">
            <label className="form-label">
              <span className="required-star">*</span><PortalText text={" Clinic Name"} /></label>
            <PortalElement as="input"
              type="text"
              className="form-input"
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              placeholder="Enter clinic name"
            />
          </div>

          {/* Phone Number */}
          <div className="form-group">
            <label className="form-label">
              <span className="required-star">*</span><PortalText text={" Phone Number"} /></label>
            <PortalElement as="input"
              type="tel"
              className="form-input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter phone number"
              maxLength={10}
            />
          </div>

          {/* Location Section */}
          <div className="form-group">
            <label className="form-label" htmlFor="clinic-opening-time"><span className="required-star">*</span> <PortalText text="Opening Time" /></label>
            <input id="clinic-opening-time" type="time" className="form-input" value={openingTime} onChange={e => setOpeningTime(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="clinic-closing-time"><span className="required-star">*</span> <PortalText text="Closing Time" /></label>
            <input id="clinic-closing-time" type="time" className="form-input" value={closingTime} onChange={e => setClosingTime(e.target.value)} required />
            <small><PortalText text="A closing time earlier than the opening time means the clinic closes the next day." /></small>
          </div>

          <div className="form-section">
            <div className="section-header">
              <h3><PortalText text={"📍 Location Details"} /></h3>
              <span className="required-badge"><PortalText text={"Required"} /></span>
            </div>
            
            <div className="form-group">
              <label className="form-label">
                <span className="required-star">*</span><PortalText text={" Full Address"} /></label>
              <PortalElement as="textarea"
                className="form-textarea"
                placeholder="Enter complete clinic address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows="3"
              />
            </div>

            <button className="btn-location" onClick={getCurrentLocation}><PortalText text={"📍 Get Current Location"} /></button>

            {location.lat != null && (
              <div className="location-coordinates">
                <div className="coord-box">
                  <span className="coord-label"><PortalText text={"Latitude:"} /></span>
                  <span className="coord-value">{location.lat}</span>
                </div>
                <div className="coord-box">
                  <span className="coord-label"><PortalText text={"Longitude:"} /></span>
                  <span className="coord-value">{location.lng}</span>
                </div>
              </div>
            )}
          </div>

          <div className="form-section clinic-logo-section">
            <div className="section-header">
              <h3><PortalText text="Clinic logo" /></h3>
              <span className="optional-badge"><PortalText text="Optional" /></span>
            </div>
            <p className="clinic-logo-description"><PortalText text="This logo will appear on your clinic QR poster. If you do not upload one, the Humaeli logo will be used." /></p>
            <label className="clinic-logo-picker" htmlFor="new-clinic-logo">
            <input id="new-clinic-logo" className="clinic-logo-input" type="file" accept="image/jpeg,image/png,image/webp" disabled={['loading', 'succeeded', 'partial'].includes(status)} onChange={event => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
                setMessage('Choose a JPG, PNG or WebP logo of 5 MB or smaller.'); setStatus('failed'); event.target.value = ''; return;
              }
              setClinicLogo(file); setMessage(''); setStatus('idle'); event.target.value = '';
            }} />
            <span className="clinic-logo-picker-icon"><ImagePlus size={23} aria-hidden="true" /></span>
            <span className="clinic-logo-picker-copy"><strong><PortalText text={clinicLogo ? "Change clinic logo" : "Upload clinic logo"} /></strong><small><PortalText text="JPG, PNG or WebP, up to 5 MB." /></small></span>
            </label>
            {logoPreview && <div className="clinic-logo-preview"><img src={logoPreview} alt="Clinic logo preview" /><div><strong><PortalText text="Logo preview" /></strong><span>{clinicLogo?.name}</span></div><button type="button" disabled={['loading', 'succeeded', 'partial'].includes(status)} onClick={() => setClinicLogo(null)}><Trash2 size={16} aria-hidden="true" /><PortalText text="Remove" /></button></div>}
          </div>

          {/* Upload Photos */}
          <div className="form-section">
            <div className="section-header">
              <h3><PortalText text={"📸 Clinic Photos"} /></h3>
              <span className="optional-badge"><PortalText text={"Optional"} /></span>
            </div>
            
            <div className="upload-area">
              <label className="upload-label">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="upload-input"
                />
                <div className="upload-content">
                  <span className="upload-icon">📷</span>
                  <p><PortalText text={"Click to upload clinic image"} /></p>
                  <small><PortalText text={"Supports JPG, PNG, WebP (Max 5MB)"} /></small>
                </div>
              </label>
            </div>
          </div>

          {/* Photo Preview */}
          {previewUrls.length > 0 && (
            <div className="photo-preview-section">
              <h4><PortalText text={"Photo Preview ("} />{previewUrls.length})</h4>
              <div className="preview-grid">
                {previewUrls.map((src, i) => (
                  <div className="preview-card" key={i}>
                    <img src={src} alt={`preview-${i}`} />
                    <div className="preview-info">
                      <span><PortalText text={"Photo "} />{i + 1}</span>
                      <button 
                        className="remove-photo"
                        onClick={() => {
                          const newPhotos = photos.filter((_, index) => index !== i);
                          const newUrls = previewUrls.filter((_, index) => index !== i);
                          setPhotos(newPhotos);
                          setPreviewUrls(newUrls);
                        }}
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Message */}
          {message && (
            <div className={`alert-message alert-${status === 'partial' ? 'failed' : status}`} role="status">
              {status === 'loading' && <span className="alert-icon">⏳</span>}
              {status === 'succeeded' && <span className="alert-icon">✅</span>}
              {status === 'failed' && <span className="alert-icon">❌</span>}
              <span>{message}</span>
            </div>
          )}

          {/* Action Buttons */}
          {savedQr?.walkinQrCode && <section className="clinic-qr-management">
            <h3>{savedQr.name}<PortalText text={" — Walk-in QR"} /></h3>
            <p><PortalText text={"Print this QR at this clinic. Patients will join this doctor's queue here."} /></p>
            <img src={savedQr.walkinQrCode} width="220" height="220" alt={`Walk-in QR for ${savedQr.name}`} />
            <p>{poster ? <a href={poster} download={`clinic-${savedQr.doctorClinicId}-qr.png`}><PortalText text={"Download QR"} /></a> : <span role="status">{posterError || 'Preparing QR image...'}</span>} · <a href={savedQr.walkinQrUrl} target="_blank" rel="noreferrer"><PortalText text={"Open walk-in page"} /></a></p>
          </section>}
          <div className="action-buttons">
            <button className="btn-cancel" disabled={status === 'loading'} onClick={handleCancel}>
              {['succeeded', 'partial'].includes(status) ? <PortalText text={"Add another clinic"} /> : <PortalText text={"Cancel"} />}
            </button>
            <button className="btn-save" disabled={['loading', 'succeeded', 'partial'].includes(status)} onClick={handleSave}>
              {status === 'loading' ? <PortalText text={"Saving..."} /> : <PortalText text={"Save Clinic"} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
