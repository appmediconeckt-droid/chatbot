import { useEffect, useState } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../axiosConfig';
import { SPECIALIZATION_OPTIONS } from './professionalOptions';

const defaults = SPECIALIZATION_OPTIONS.filter(value => value !== 'Other');
const merge = (values) => {
  const unique = new Map();
  [...defaults, ...values].forEach(value => {
    if (typeof value === 'string' && value.trim() && value.toLowerCase() !== 'other') {
      const name = value.trim();
      if (!unique.has(name.toLowerCase())) unique.set(name.toLowerCase(), name);
    }
  });
  return [...unique.values()];
};

export default function useSpecializationOptions() {
  const [options, setOptions] = useState(defaults);
  useEffect(() => {
    let active = true;
    axios.get(`${API_BASE_URL}/api/auth/specializations`).then(({ data }) => {
      if (active) setOptions(current => merge([...current, ...(Array.isArray(data.options) ? data.options : [])]));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const addOption = async (value) => {
    const name = value.trim().replace(/\s+/g, ' ');
    const existing = options.find(option => option.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    const { data } = await axios.post(`${API_BASE_URL}/api/auth/specializations`, { name });
    setOptions(current => merge([...current, data.name]));
    return data.name;
  };
  return { options, addOption };
}
