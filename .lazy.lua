return {
  {
    "MeanderingProgrammer/render-markdown.nvim",
    ft = "markdown",
    opts = {},
  },
  {
    "aklt/plantuml-syntax",
    lazy = false,
  },
  {
    "weirongxu/plantuml-previewer.vim",
    ft = "plantuml",
    dependencies = {
      "tyru/open-browser.vim",
      "aklt/plantuml-syntax",
    },
    config = function(plugin)
      local project = vim.fn.sha256(vim.fn.getcwd()):sub(1, 12)
      local viewer = vim.fn.stdpath("cache") .. "/plantuml-preview/" .. project
      local server

      vim.g["plantuml_previewer#plantuml_jar_path"] = "/opt/plantuml/plantuml.jar"
      vim.g["plantuml_previewer#viewer_path"] = viewer

      local function stop()
        vim.fn["plantuml_previewer#stop"]()
        if server then
          vim.fn.jobstop(server)
          server = nil
        end
      end

      vim.api.nvim_create_user_command("PlantumlPreviewStart", function()
        if vim.bo.filetype ~= "plantuml" then
          vim.notify("Open a PlantUML buffer first", vim.log.levels.ERROR)
          return
        end

        vim.fn.mkdir(viewer, "p", 448)
        local output = vim.fn.system({ "cp", "-R", plugin.dir .. "/viewer/.", viewer })
        if vim.v.shell_error ~= 0 then
          vim.notify(output, vim.log.levels.ERROR)
          return
        end

        if vim.fn["plantuml_previewer#start"]() == 0 then
          return
        end

        if server then
          vim.notify("Preview: http://127.0.0.1:8765/")
          return
        end

        local errors = {}
        local job = vim.fn.jobstart({
          "python3", "-m", "http.server", "8765",
          "--bind", "127.0.0.1", "--directory", viewer,
        }, {
          stderr_buffered = true,
          on_stderr = function(_, data)
            errors = data
          end,
          on_exit = function(id, code)
            if server ~= id then
              return
            end
            server = nil
            if code ~= 0 then
              vim.schedule(function()
                vim.notify("Preview server failed: " .. table.concat(errors, "\n"), vim.log.levels.ERROR)
              end)
            end
          end,
        })

        if job <= 0 then
          vim.notify("Could not start preview server; ensure python3 is installed", vim.log.levels.ERROR)
          return
        end

        server = job
        vim.notify("Preview: http://127.0.0.1:8765/ (open manually in your host browser)")
      end, {})

      vim.api.nvim_create_user_command("PlantumlPreviewStop", stop, {})
      vim.api.nvim_create_autocmd("VimLeavePre", {
        group = vim.api.nvim_create_augroup("PracticumPlantUMLPreview", { clear = true }),
        callback = stop,
      })
    end,
  },
}
