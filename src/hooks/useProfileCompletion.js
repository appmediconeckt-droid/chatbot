import { getProfileCompletion } from "../utils/profileCompletion";

export default function useProfileCompletion(saved, draft, editing) {
  return {
    completion: editing ? getProfileCompletion(draft) : saved,
    pending: false,
    error: false,
    editing,
  };
}
