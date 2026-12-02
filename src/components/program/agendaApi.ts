import { api } from "../../api/axios";
import type { AgendaResponse } from "./program.types";

export const fetchAgenda = () => api.get<AgendaResponse>("/agenda").then((r) => r.data);
