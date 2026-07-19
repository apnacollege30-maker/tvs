import React, { useState, useEffect } from 'react';
import { INDIAN_STATES_AND_UTS, QUALIFICATIONS } from '../lib/constants';
import { CandidateFormData } from '../types';
import { CheckCircle2, Upload, AlertCircle, Calendar, ShieldCheck, HelpCircle, GraduationCap, Briefcase, MapPin, User, ChevronRight, ChevronLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CandidateFormProps {
  onFormSubmit: (data: CandidateFormData) => Promise<void>;
  spreadsheetConnected: boolean;
}

const initialFormState: CandidateFormData = {
  fullName: '',
  fatherName: '',
  dob: '',
  age: 0,
  gender: '',
  mobileNumber: '',
  email: '',
  state: 'Tamil Nadu',
  district: '',
  mandal: '',
  landmark: '',
  highestQualification: '',
  branch: '',
  collegeName: '',
  university: '',
  yearOfPassing: '',
  percentageCgpa: '',
  isFresher: '',
  previousCompany: '',
  experienceYears: '',
  currentSalary: '',
  expectedSalary: '',
  preferredLocation: '',
  canJoinImmediately: '',
  resumeName: '',
};

const getInputClass = (hasError: boolean, isRightRoundedOnly: boolean = false) => {
  const base = `w-full px-3.5 py-2.5 text-sm bg-white border-[1px] focus:ring-[1px] focus:ring-slate-900/10 focus:outline-none transition-all duration-150`;
  const rounded = isRightRoundedOnly ? 'rounded-r-[1px]' : 'rounded-[1px]';
  const borderAndHover = hasError 
    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/10' 
    : 'border-slate-200 hover:border-slate-400 focus:border-slate-800';
  return `${base} ${rounded} ${borderAndHover}`;
};

export default function CandidateForm({ onFormSubmit, spreadsheetConnected }: CandidateFormProps) {
  const [formData, setFormData] = useState<CandidateFormData>(initialFormState);
  const [currentStep, setCurrentStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Auto-calculate Age when DOB changes
  useEffect(() => {
    if (formData.dob) {
      const birthDate = new Date(formData.dob);
      const today = new Date();
      let calculatedAge = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        calculatedAge--;
      }
      setFormData(prev => ({ ...prev, age: Math.max(0, calculatedAge) }));
    }
  }, [formData.dob]);

  const validateField = (name: string, value: any): string => {
    switch (name) {
      case 'fullName':
        return value.trim() ? '' : 'Full Name is required';
      case 'fatherName':
        return value.trim() ? '' : "Father's Name is required";
      case 'dob':
        return value ? '' : 'Date of Birth is required';
      case 'gender':
        return value ? '' : 'Gender selection is required';
      case 'mobileNumber':
        return /^[0-9]{10}$/.test(value) ? '' : 'Mobile number must be exactly 10 digits';
      case 'whatsappNumber':
        return '';
      case 'email':
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Enter a valid email address';
      case 'district':
        return value.trim() ? '' : 'District is required';
      case 'pinCode':
        return '';
      case 'highestQualification':
        return value ? '' : 'Highest Qualification is required';
      case 'collegeName':
        return value.trim() ? '' : 'College name is required';
      case 'yearOfPassing':
        return value ? '' : 'Year of passing is required';
      case 'percentageCgpa':
        return value.trim() ? '' : 'Percentage or CGPA is required';
      case 'isFresher':
        return value ? '' : 'Please select if you are a Fresher';
      case 'previousCompany':
        return formData.isFresher === 'No' && !value.trim() ? 'Previous company is required' : '';
      case 'experienceYears':
        return formData.isFresher === 'No' && !value ? 'Years of experience is required' : '';
      case 'preferredLocation':
        return value ? '' : 'Work location preference is required';
      case 'canJoinImmediately':
        return value ? '' : 'Immediate joining availability is required';
      case 'resumeName':
        return value ? '' : 'Resume upload (PDF) is required';
      default:
        return '';
    }
  };

  const validateStep = (step: number): boolean => {
    const stepErrors: Record<string, string> = {};
    let fieldsToValidate: string[] = [];

    if (step === 0) {
      fieldsToValidate = ['fullName', 'fatherName', 'dob', 'gender', 'mobileNumber', 'email'];
    } else if (step === 1) {
      fieldsToValidate = ['district'];
    } else if (step === 2) {
      fieldsToValidate = ['highestQualification', 'collegeName', 'yearOfPassing', 'percentageCgpa'];
    } else if (step === 3) {
      fieldsToValidate = ['isFresher'];
      if (formData.isFresher === 'No') {
        fieldsToValidate.push('previousCompany', 'experienceYears');
      }
    } else if (step === 4) {
      fieldsToValidate = ['preferredLocation', 'canJoinImmediately', 'resumeName'];
    }

    fieldsToValidate.forEach(field => {
      const error = validateField(field, (formData as any)[field]);
      if (error) {
        stepErrors[field] = error;
      }
    });

    setErrors(stepErrors);
    return Object.keys(stepErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    setCurrentStep(prev => prev - 1);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;

    setFormData(prev => ({
      ...prev,
      [name]: val
    }));

    // Clear error immediately
    if (errors[name]) {
      setErrors(prev => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = (file: File) => {
    if (file.type !== 'application/pdf') {
      setErrors(prev => ({ ...prev, resumeName: 'Only PDF files are supported.' }));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrors(prev => ({ ...prev, resumeName: 'File size exceeds maximum limit of 10 MB.' }));
      return;
    }

    setFormData(prev => ({
      ...prev,
      resumeName: file.name
    }));

    setErrors(prev => {
      const updated = { ...prev };
      delete updated['resumeName'];
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateStep(4)) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onFormSubmit(formData);
      setSubmitSuccess(true);
    } catch (err: any) {
      setErrors(prev => ({ ...prev, submit: err.message || 'Submission failed. Please try again.' }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const steps = [
    { label: 'Personal Information', icon: User },
    { label: 'Address Details', icon: MapPin },
    { label: 'Academic Records', icon: GraduationCap },
    { label: 'Employment', icon: Briefcase },
    { label: 'Job Preferences', icon: ShieldCheck },
  ];

  if (submitSuccess) {
    return (
      <div id="success-screen" className="max-w-2xl mx-auto my-12 bg-white rounded-[3px] shadow-sm border-[1px] border-slate-200 overflow-hidden font-sans">
        <div className="bg-blue-900 text-white p-8 text-center border-b-[1px] border-blue-950">
          <h1 className="text-2xl font-bold tracking-tight">Brakes India Private Limited</h1>
          <p className="text-blue-200 text-sm mt-1">TVS Brake Manufacturing Group</p>
        </div>
        <div className="p-12 text-center flex flex-col items-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 15 }}
            className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500 mb-6 border-[1px] border-emerald-100"
          >
            <CheckCircle2 size={48} className="stroke-[1.5]" />
          </motion.div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Application Submitted Successfully</h2>
          <div className="mb-6 p-3.5 bg-slate-50 border-[1px] border-slate-200 rounded-[3px] text-xs text-slate-700 max-w-md inline-flex items-center space-x-2.5 font-medium shadow-sm">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shrink-0" />
            <span>Successfully recorded & auto-saved to <strong>Excel/Google Sheet Database</strong></span>
          </div>
          <div className="max-w-md text-slate-600 space-y-4 mb-8 text-center leading-relaxed text-sm">
            <p className="font-semibold text-slate-800 text-base">
              Thank you for applying to Brakes India Pvt Ltd (TVS Brake Manufacturing).
            </p>
            <p>
              Your details have been securely recorded in our live applicant database. Our HR team will review your application and contact shortlisted candidates.
            </p>
            <p>
              An automated verification confirmation has been processed. Please keep your original academic and identity certificates ready for physical verification during screening cycles.
            </p>
          </div>
          <button
            onClick={() => {
              setFormData(initialFormState);
              setCurrentStep(0);
              setSubmitSuccess(false);
            }}
            className="px-6 py-3 bg-blue-700 hover:bg-blue-800 text-white font-medium text-sm rounded transition-colors focus:ring-2 focus:ring-blue-700/10 focus:outline-none cursor-pointer"
          >
            Apply for Another Position
          </button>
        </div>
      </div>
    );
  }

  const StepIcon = steps[currentStep].icon;

  return (
    <div id="recruitment-form-container" className="max-w-3xl mx-auto my-8 bg-white rounded-lg shadow-sm border-[1px] border-slate-200 overflow-hidden">
      {/* Header Banner */}
      <div className="bg-blue-900 text-white p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center border-b-[1px] border-blue-950 italic">
        <div>
          <span className="text-xs bg-blue-500/20 text-blue-200 font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full border-[1px] border-blue-500/30">
            Freshers Application 2026
          </span>
          <h1 className="text-2xl font-bold tracking-tight mt-2.5">Brakes India Pvt Ltd</h1>
          <p className="text-slate-300 text-xs mt-1">MTH Road, Padi, Chennai, Tamil Nadu – 600050 (TVS Brake Manufacturing)</p>
        </div>
        <div className="mt-4 md:mt-0 text-left md:text-right text-xs text-slate-300 space-y-0.5">
          <p className="font-medium text-white">Landmark: Near Lucas TVS Bus Stop</p>
          <p>Mon - Sat: 8:00 AM – 6:30 PM</p>
        </div>
      </div>

      {/* Progress Stepper */}
      <div className="px-6 py-4 bg-slate-50 border-b-[1px] border-slate-200 flex items-center justify-between overflow-x-auto whitespace-nowrap">
        <div className="flex items-center space-x-2 md:space-x-4">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isActive = idx === currentStep;
            const isCompleted = idx < currentStep;
            return (
              <React.Fragment key={idx}>
                {idx > 0 && <div className={`w-4 h-[1px] md:w-8 ${isCompleted ? 'bg-blue-700' : 'bg-slate-200'}`} />}
                <div className="flex items-center space-x-1.5">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-blue-700 text-white ring-[1px] ring-blue-700/30'
                        : isCompleted
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {isCompleted ? <CheckCircle2 size={14} className="stroke-[2.5]" /> : idx + 1}
                  </div>
                  <span
                    className={`hidden md:inline text-xs font-medium ${
                      isActive ? 'text-slate-900 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              </React.Fragment>
            );
          })}
        </div>
        <span className="text-xs bg-slate-200 text-slate-700 font-semibold px-2 py-0.5 rounded ml-4">
          Step {currentStep + 1} of 5
        </span>
      </div>

      {/* Form Content */}
      <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6">
        <div className="flex items-center space-x-3 pb-4 border-b-[1px] border-slate-200">
          <div className="p-2 bg-blue-50 text-slate-900 rounded-lg">
            <StepIcon size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">{steps[currentStep].label}</h2>
            <p className="text-xs text-gray-500">Please provide precise and verified inputs matching your certificates</p>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.15 }}
            className="space-y-5"
          >
            {/* STEP 1: PERSONAL INFORMATION */}
            {currentStep === 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label htmlFor="fullName" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="fullName"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleInputChange}
                    placeholder="Enter name as in certificate (e.g. KUMARAN S)"
                    className={getInputClass(!!errors.fullName)}
                  />
                  {errors.fullName && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.fullName}</p>}
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="fatherName" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Father's Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="fatherName"
                    name="fatherName"
                    value={formData.fatherName}
                    onChange={handleInputChange}
                    placeholder="Enter your father's full name"
                    className={getInputClass(!!errors.fatherName)}
                  />
                  {errors.fatherName && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.fatherName}</p>}
                </div>

                <div>
                  <label htmlFor="dob" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Date of Birth <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      id="dob"
                      name="dob"
                      value={formData.dob}
                      onChange={handleInputChange}
                      className={getInputClass(!!errors.dob)}
                    />
                  </div>
                  {errors.dob && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.dob}</p>}
                </div>

                <div>
                  <label htmlFor="age" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Age (Auto-Calculated)
                  </label>
                  <input
                    type="number"
                    id="age"
                    name="age"
                    value={formData.age || ''}
                    readOnly
                    placeholder="Provide DOB to compute"
                    className="w-full px-3.5 py-2.5 text-sm bg-gray-50 border border-slate-200 hover:border-slate-300 rounded-[1px] text-gray-500 focus:outline-none transition-all duration-150"
                  />
                </div>

                <div>
                  <label htmlFor="gender" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Gender <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="gender"
                    name="gender"
                    value={formData.gender}
                    onChange={handleInputChange}
                    className={getInputClass(!!errors.gender)}
                  >
                    <option value="">Select Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                  {errors.gender && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.gender}</p>}
                </div>

                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="candidate@example.com"
                    className={getInputClass(!!errors.email)}
                  />
                  {errors.email && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.email}</p>}
                </div>

                <div>
                  <label htmlFor="mobileNumber" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Mobile Number (+91) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative flex rounded-[1px]">
                    <span className="inline-flex items-center px-3.5 rounded-l-[1px] border border-r-0 border-slate-200 bg-gray-50 text-gray-500 text-sm font-medium transition-all duration-150">
                      +91
                    </span>
                    <input
                      type="tel"
                      id="mobileNumber"
                      name="mobileNumber"
                      maxLength={10}
                      value={formData.mobileNumber}
                      onChange={handleInputChange}
                      placeholder="9876543210"
                      className={getInputClass(!!errors.mobileNumber, true)}
                    />
                  </div>
                  {errors.mobileNumber && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.mobileNumber}</p>}
                </div>
              </div>
            )}

            {/* STEP 2: ADDRESS DETAILS */}
            {currentStep === 1 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="state" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    State / Union Territory <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="state"
                    name="state"
                    value={formData.state}
                    onChange={handleInputChange}
                    className={getInputClass(false)}
                  >
                    {INDIAN_STATES_AND_UTS.map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="district" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    District <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="district"
                    name="district"
                    value={formData.district}
                    onChange={handleInputChange}
                    placeholder="Enter district"
                    className={getInputClass(!!errors.district)}
                  />
                  {errors.district && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.district}</p>}
                </div>

                <div>
                  <label htmlFor="mandal" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Mandal / Taluk
                  </label>
                  <input
                    type="text"
                    id="mandal"
                    name="mandal"
                    value={formData.mandal}
                    onChange={handleInputChange}
                    placeholder="Enter mandal or taluk"
                    className={getInputClass(false)}
                  />
                </div>

                <div>
                  <label htmlFor="landmark" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Nearby Landmark
                  </label>
                  <input
                    type="text"
                    id="landmark"
                    name="landmark"
                    value={formData.landmark}
                    onChange={handleInputChange}
                    placeholder="e.g. Near Bus Station, temple"
                    className={getInputClass(false)}
                  />
                </div>
              </div>
            )}

            {/* STEP 3: ACADEMIC RECORDS */}
            {currentStep === 2 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="highestQualification" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Highest Qualification <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="highestQualification"
                    name="highestQualification"
                    value={formData.highestQualification}
                    onChange={handleInputChange}
                    className={getInputClass(!!errors.highestQualification)}
                  >
                    <option value="">Select Qualification</option>
                    {QUALIFICATIONS.map((qual) => (
                      <option key={qual} value={qual}>
                        {qual}
                      </option>
                    ))}
                  </select>
                  {errors.highestQualification && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.highestQualification}</p>}
                </div>

                <div>
                  <label htmlFor="branch" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Branch / Specialization
                  </label>
                  <input
                    type="text"
                    id="branch"
                    name="branch"
                    value={formData.branch}
                    onChange={handleInputChange}
                    placeholder="e.g. Mechanical, EEE, Science, Fitter"
                    className={getInputClass(false)}
                  />
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="collegeName" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    College / School Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="collegeName"
                    name="collegeName"
                    value={formData.collegeName}
                    onChange={handleInputChange}
                    placeholder="Enter full name of college or high school"
                    className={getInputClass(!!errors.collegeName)}
                  />
                  {errors.collegeName && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.collegeName}</p>}
                </div>

                <div>
                  <label htmlFor="university" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Board / University
                  </label>
                  <input
                    type="text"
                    id="university"
                    name="university"
                    value={formData.university}
                    onChange={handleInputChange}
                    placeholder="e.g. Anna University, State Board"
                    className={getInputClass(false)}
                  />
                </div>

                <div>
                  <label htmlFor="yearOfPassing" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Year of Passing <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="yearOfPassing"
                    name="yearOfPassing"
                    value={formData.yearOfPassing}
                    onChange={handleInputChange}
                    className={getInputClass(!!errors.yearOfPassing)}
                  >
                    <option value="">Select Year</option>
                    {Array.from({ length: 15 }, (_, i) => new Date().getFullYear() - i).map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                  {errors.yearOfPassing && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.yearOfPassing}</p>}
                </div>

                <div>
                  <label htmlFor="percentageCgpa" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Percentage / CGPA <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="percentageCgpa"
                    name="percentageCgpa"
                    value={formData.percentageCgpa}
                    onChange={handleInputChange}
                    placeholder="e.g. 82% or 8.4 CGPA"
                    className={getInputClass(!!errors.percentageCgpa)}
                  />
                  {errors.percentageCgpa && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.percentageCgpa}</p>}
                </div>
              </div>
            )}

            {/* STEP 4: EMPLOYMENT STATUS */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-3">
                    Are you a Fresher? <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    <label
                      className={`flex items-center justify-center p-4 rounded-[1px] border-[1px] cursor-pointer transition-all ${
                        formData.isFresher === 'Yes'
                          ? 'border-slate-900 bg-slate-50 text-slate-900 font-semibold'
                          : 'border-slate-200 hover:border-slate-400 text-gray-500'
                      }`}
                    >
                      <input
                        type="radio"
                        name="isFresher"
                        value="Yes"
                        checked={formData.isFresher === 'Yes'}
                        onChange={handleInputChange}
                        className="sr-only"
                      />
                      <span>Yes, I am a Fresher</span>
                    </label>

                    <label
                      className={`flex items-center justify-center p-4 rounded-[1px] border-[1px] cursor-pointer transition-all ${
                        formData.isFresher === 'No'
                          ? 'border-slate-900 bg-slate-50 text-slate-900 font-semibold'
                          : 'border-slate-200 hover:border-slate-400 text-gray-500'
                      }`}
                    >
                      <input
                        type="radio"
                        name="isFresher"
                        value="No"
                        checked={formData.isFresher === 'No'}
                        onChange={handleInputChange}
                        className="sr-only"
                      />
                      <span>No, I have Experience</span>
                    </label>
                  </div>
                  {errors.isFresher && <p className="text-xs text-rose-500 mt-2 flex items-center gap-1"><AlertCircle size={12} /> {errors.isFresher}</p>}
                </div>

                {formData.isFresher === 'No' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t-[1px] border-slate-200"
                  >
                    <div className="md:col-span-2">
                      <label htmlFor="previousCompany" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                        Previous Company Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        id="previousCompany"
                        name="previousCompany"
                        value={formData.previousCompany}
                        onChange={handleInputChange}
                        placeholder="e.g. ABC Engineering Ltd"
                        className={getInputClass(!!errors.previousCompany)}
                      />
                      {errors.previousCompany && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.previousCompany}</p>}
                    </div>

                    <div>
                      <label htmlFor="experienceYears" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                        Total Experience (in Years) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        id="experienceYears"
                        name="experienceYears"
                        min={0}
                        max={40}
                        value={formData.experienceYears}
                        onChange={handleInputChange}
                        placeholder="e.g. 2"
                        className={getInputClass(!!errors.experienceYears)}
                      />
                      {errors.experienceYears && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.experienceYears}</p>}
                    </div>

                    <div>
                      <label htmlFor="currentSalary" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                        Current Salary (INR per Annum)
                      </label>
                      <input
                        type="text"
                        id="currentSalary"
                        name="currentSalary"
                        value={formData.currentSalary}
                        onChange={handleInputChange}
                        placeholder="e.g. Rs. 2,50,000"
                        className={getInputClass(false)}
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label htmlFor="expectedSalary" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                        Expected Salary (INR per Annum)
                      </label>
                      <input
                        type="text"
                        id="expectedSalary"
                        name="expectedSalary"
                        value={formData.expectedSalary}
                        onChange={handleInputChange}
                        placeholder="e.g. Rs. 3,00,000"
                        className={getInputClass(false)}
                      />
                    </div>
                  </motion.div>
                )}
              </div>
            )}

            {/* STEP 5: PREFERENCES, RESUME & DECLARATION */}
            {currentStep === 4 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="preferredLocation" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                      Preferred Work Location <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="preferredLocation"
                      name="preferredLocation"
                      value={formData.preferredLocation}
                      onChange={handleInputChange}
                      className={getInputClass(!!errors.preferredLocation)}
                    >
                      <option value="">Select Preferred Location</option>
                      <option value="Chennai">Chennai (Padi Plant)</option>
                      <option value="Any Location">Any Location / Open to relocation</option>
                    </select>
                    {errors.preferredLocation && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.preferredLocation}</p>}
                  </div>

                  <div>
                    <label htmlFor="canJoinImmediately" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                      Can you Join Immediately? <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="canJoinImmediately"
                      name="canJoinImmediately"
                      value={formData.canJoinImmediately}
                      onChange={handleInputChange}
                      className={getInputClass(!!errors.canJoinImmediately)}
                    >
                      <option value="">Select Availability</option>
                      <option value="Yes">Yes, Immediately</option>
                      <option value="Within 15 Days">Within 15 Days</option>
                      <option value="Within 30 Days">Within 30 Days</option>
                    </select>
                    {errors.canJoinImmediately && <p className="text-xs text-rose-500 mt-1 flex items-center gap-1"><AlertCircle size={12} /> {errors.canJoinImmediately}</p>}
                  </div>
                </div>

                {/* File Upload Component */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Upload Resume (PDF Only) <span className="text-rose-500">*</span>
                  </label>
                  <div
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    className={`border-[1px] border-dashed rounded-[1px] py-16 px-8 text-center transition-all ${
                      dragActive ? 'border-slate-800 bg-slate-50/50' : 'border-slate-300 bg-slate-50/20 hover:border-slate-800'
                    }`}
                  >
                    <input
                      type="file"
                      id="resumeUpload"
                      accept=".pdf"
                      onChange={handleFileInput}
                      className="hidden"
                    />
                    <label htmlFor="resumeUpload" className="cursor-pointer flex flex-col items-center">
                      <div className="p-4 bg-white rounded-full text-blue-700 mb-3 border-[1px] border-gray-100 shadow-sm">
                        <Upload size={32} />
                      </div>
                      <span className="text-sm font-bold text-slate-800">
                        {formData.resumeName ? 'Change Resume PDF' : 'Drag & drop or click to upload your resume'}
                      </span>
                      <span className="text-xs text-gray-500 mt-1">Supports PDF format (high capacity upload)</span>
                    </label>

                    {formData.resumeName && (
                      <div className="mt-4 p-2 bg-emerald-50 border-[1px] border-emerald-100 rounded-[1px] inline-flex items-center space-x-2 text-xs font-medium text-emerald-800">
                        <CheckCircle2 size={14} />
                        <span>Selected file: <strong>{formData.resumeName}</strong></span>
                      </div>
                    )}
                  </div>
                  {errors.resumeName && <p className="text-xs text-rose-500 mt-1.5 flex items-center gap-1"><AlertCircle size={12} /> {errors.resumeName}</p>}
                </div>

                {/* Declaration Block */}
                <div className="pt-4 border-t-[1px] border-slate-200">
                  <div className="flex items-start space-x-3 bg-slate-50 p-4 border-[1px] border-slate-200 rounded-[1px]">
                    <ShieldCheck className="text-blue-700 shrink-0 mt-0.5" size={16} />
                    <p className="text-xs text-slate-600 leading-relaxed font-medium">
                      I hereby declare that the information provided by me in this application is true, complete, and correct to the best of my knowledge and belief. I understand that if any information is found incorrect or falsified at any stage, Brakes India Pvt Ltd reserves the full right to cancel my candidacy.
                    </p>
                  </div>
                </div>

                {errors.submit && (
                  <div className="p-3 bg-rose-50 border-[1px] border-rose-100 text-rose-700 rounded-[1px] text-xs font-medium flex items-center gap-2">
                    <AlertCircle size={14} />
                    <span>{errors.submit}</span>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Buttons Controls */}
        <div className="flex justify-between items-center pt-6 border-t-[1px] border-slate-200">
          {currentStep > 0 ? (
            <button
              type="button"
              onClick={handlePrev}
              className="flex items-center space-x-1.5 px-4 py-2 border-[1px] border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-[1px] transition-colors focus:outline-none cursor-pointer"
            >
              <ChevronLeft size={16} />
              <span>Previous Step</span>
            </button>
          ) : (
            <div />
          )}

          {currentStep < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="flex items-center space-x-1.5 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-[1px] transition-colors focus:outline-none cursor-pointer shadow-sm shadow-blue-100"
            >
              <span>Continue</span>
              <ChevronRight size={16} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={isSubmitting}
              className={`flex items-center space-x-1.5 px-6 py-3 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-[1px] transition-all focus:outline-none shadow-md shadow-blue-100 hover:shadow-lg cursor-pointer ${
                isSubmitting ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              <span>{isSubmitting ? 'Submitting Application...' : 'Submit Application to TVS'}</span>
              <CheckCircle2 size={16} />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
